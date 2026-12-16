"""Measures how well photos are read (evaluation E1 in docs/PRODUCTION_PLAN.md). Costs real money.

FOLDER holds photos of filled-in sheets and labels.json, written by people who read the sheets:
    [{"file": "sheet-01.jpg", "topic": "fractions", "answers": {"1": "1/3", "2": "2/5", ...}}]
An entry can also be one answer box, as app.jobs.quality writes them from schools that agreed:
    [{"box": "3f9a.png", "question": {...}, "answer": "1/3"}]
Run: LLM_MODE=real ANTHROPIC_API_KEY=... uv run python -m app.ai.eval_sheets FOLDER
Keep photos of real students out of the repository.
"""

import asyncio
import json
import sys
from dataclasses import dataclass
from pathlib import Path

from app.ai.claude import AIUsage, build_client
from app.ai.fake import SEED
from app.ai.sheets import ClaudeSheetReader, Crop, SheetReader
from app.config import get_settings
from app.domain.equivalence import same_answer
from app.domain.grading import Read, grade
from app.pipeline import align
from app.schemas.check import DiagnosticQuestion

# Targets from the plan.
MIN_SURE_ACCURACY, MIN_WRONG_FLAGGED = 0.98, 0.90


@dataclass(frozen=True)
class Report:
    sheets: int
    unusable: dict[str, str]  # file -> reason
    sure: int
    sure_right: int
    wrong: int
    wrong_flagged: int

    @property
    def sure_accuracy(self) -> float:
        return self.sure_right / self.sure if self.sure else 0

    @property
    def flagged_share(self) -> float:
        """Of the reads that were wrong, how many were sent to the teacher."""
        return self.wrong_flagged / self.wrong if self.wrong else 1

    @property
    def passed(self) -> bool:
        return self.sure_accuracy >= MIN_SURE_ACCURACY and self.flagged_share >= MIN_WRONG_FLAGGED


def questions_for(topic: str) -> list[DiagnosticQuestion]:
    tests = json.loads((SEED / "diagnostics.json").read_text(encoding="utf-8"))
    test = next(t for t in tests if t["topic"] == topic)
    return [DiagnosticQuestion.model_validate(q) for q in test["questions"]]


async def evaluate(folder: Path, labels: list[dict[str, object]], reader: SheetReader) -> Report:
    unusable: dict[str, str] = {}
    results: list[tuple[bool, bool]] = []  # (sure, right) for every answer
    for label in labels:
        name, truth = str(label["file"]), label["answers"]
        assert isinstance(truth, dict)
        try:
            page = align.straighten(await asyncio.to_thread((folder / name).read_bytes))
        except align.SheetError as exc:
            unusable[name] = exc.reason
            continue
        boxes = [(q, align.box(page.image, q.number)) for q in questions_for(str(label["topic"]))]
        crops = [Crop(q, align.png(b), align.png(align.enhance(b))) for q, b in boxes]
        roll = page.code.roll if page.code else 0
        reads = await reader.read(roll, crops)
        for question, _ in boxes:
            n = question.number
            pair = [Read(r[n].answer, r[n].legible, r[n].alternatives) for r in reads]
            answer, doubt = grade(name, question, *pair)
            results.append((doubt is None, same_answer(answer.answer, str(truth[str(n)]))))
    return _report(len(labels) - len(unusable), unusable, results)


async def evaluate_boxes(
    folder: Path, labels: list[dict[str, object]], reader: SheetReader
) -> Report:
    """Single boxes. One call takes many boxes but each question number once, like a sheet."""
    sheets: list[dict[int, tuple[Crop, str]]] = []
    for label in labels:
        question = DiagnosticQuestion.model_validate(label["question"])
        data = await asyncio.to_thread((folder / str(label["box"])).read_bytes)
        crop = Crop(question, data, align.png(align.enhance(align.from_png(data))))
        sheet = next((s for s in sheets if question.number not in s), None)
        if sheet is None:
            sheets.append(sheet := {})
        sheet[question.number] = (crop, str(label["answer"]))
    results: list[tuple[bool, bool]] = []
    for sheet in sheets:
        reads = await reader.read(0, [crop for crop, _ in sheet.values()])
        for n, (crop, truth) in sheet.items():
            pair = [Read(r[n].answer, r[n].legible, r[n].alternatives) for r in reads]
            answer, doubt = grade("", crop.question, *pair)
            results.append((doubt is None, same_answer(answer.answer, truth)))
    return _report(len(labels), {}, results)


def _report(sheets: int, unusable: dict[str, str], results: list[tuple[bool, bool]]) -> Report:
    return Report(
        sheets=sheets,
        unusable=unusable,
        sure=sum(sure for sure, _ in results),
        sure_right=sum(sure and right for sure, right in results),
        wrong=sum(not right for _, right in results),
        wrong_flagged=sum(not sure and not right for sure, right in results),
    )


async def main() -> None:
    folder = Path(sys.argv[1])
    settings = get_settings()
    if settings.llm_mode == "fake" or settings.anthropic_api_key is None:
        raise SystemExit("Set LLM_MODE=real and ANTHROPIC_API_KEY first.")
    client = build_client(settings.llm_mode, settings.anthropic_api_key.get_secret_value())
    usages: list[AIUsage] = []

    async def record(usage: AIUsage) -> None:
        usages.append(usage)

    labels = json.loads(await asyncio.to_thread((folder / "labels.json").read_text, "utf-8"))
    reader = ClaudeSheetReader(client, record)
    boxes = [x for x in labels if "box" in x]
    whole = [x for x in labels if "box" not in x]
    if boxes:
        hard = await evaluate_boxes(folder, boxes, reader)
        print(  # CLI output
            f"Single boxes, all of them ones the app found unclear: {hard.sheets}\n"
            f"Right when sure: {hard.sure_accuracy:.1%} of {hard.sure}\n"
            f"Wrong reads sent to the teacher: {hard.flagged_share:.1%} of {hard.wrong}\n"
            f"Cost: ${sum(u.cost_usd for u in usages):.2f}\n"
            "Compare these with the last run. The plan's targets are for whole sheets."
        )
        usages.clear()
    if not whole:
        return
    report = await evaluate(folder, whole, reader)
    cost = sum(u.cost_usd for u in usages) / max(report.sheets, 1)
    print(  # CLI output
        f"Sheets read: {report.sheets}; unusable: {report.unusable or 'none'}\n"
        f"Right when sure: {report.sure_accuracy:.1%} (target {MIN_SURE_ACCURACY:.0%})\n"
        f"Wrong reads sent to the teacher: {report.flagged_share:.1%} "
        f"(target {MIN_WRONG_FLAGGED:.0%})\n"
        f"Cost per sheet: ${cost:.3f} (target $0.04)\n"
        f"{'PASSED' if report.passed else 'NOT PASSED'}"
    )


if __name__ == "__main__":
    asyncio.run(main())
