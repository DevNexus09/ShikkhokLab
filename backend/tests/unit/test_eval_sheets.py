from collections.abc import Sequence
from pathlib import Path

from app.ai.eval_sheets import evaluate, evaluate_boxes
from app.ai.fake import FakeSheetReader
from app.ai.sheets import Crop, Reads
from app.pipeline import align
from tests import seed_data
from tests.sheet_images import draw_sheet, photograph

DEMO = seed_data.tests()[0]


def labelled(roll: int, **changes: str) -> dict[str, object]:
    student = f"{DEMO.section_id}-{roll:02d}"
    answers = {str(a.question_number): a.answer for a in DEMO.answers if a.student_id == student}
    return {"file": f"{roll}.jpg", "topic": DEMO.topic, "answers": {**answers, **changes}}


async def test_report_counts_sure_wrong_and_flagged_reads(tmp_path: Path) -> None:
    for roll in (1, 2):
        sheet = draw_sheet("t-000000000000000000000000", roll, ["?"] * 10)
        (tmp_path / f"{roll}.jpg").write_bytes(photograph(sheet, seed=roll))
    (tmp_path / "3.jpg").write_bytes(b"broken")
    # Roll 1's Q3 is read two ways; say both first reads of Q3 and Q5 are wrong.
    labels = [labelled(1, **{"3": "1/4", "5": "99"}), labelled(2), labelled(3)]

    report = await evaluate(tmp_path, labels, FakeSheetReader())

    assert (report.sheets, report.unusable) == (2, {"3.jpg": "not_an_image"})
    assert (report.sure, report.sure_right) == (19, 18)
    assert (report.wrong, report.wrong_flagged) == (2, 1)
    assert not report.passed


async def test_single_boxes_are_read_like_the_boxes_of_a_sheet(tmp_path: Path) -> None:
    """Two classes' boxes can have the same question number: they go in separate calls."""
    page = align.straighten(photograph(draw_sheet("t-" + "0" * 24, 1, ["?"] * 10), seed=1)).image
    labels: list[dict[str, object]] = []
    for question in (*DEMO.questions[:3], DEMO.questions[0]):
        name = f"{len(labels)}.png"
        (tmp_path / name).write_bytes(align.png(align.box(page, question.number)))
        labels.append(
            {"box": name, "question": question.model_dump(by_alias=True), "answer": "never"}
        )
    calls: list[list[int]] = []

    class Counting(FakeSheetReader):
        async def read(self, roll: int, crops: Sequence[Crop]) -> tuple[Reads, Reads]:
            calls.append([c.question.number for c in crops])
            return await super().read(1, crops)

    report = await evaluate_boxes(tmp_path, labels, Counting())

    assert calls == [[1, 2, 3], [1]]
    assert (report.sheets, report.wrong, report.sure_right) == (4, 4, 0)
