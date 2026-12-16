"""Stands in for Claude when LLM_MODE=fake: free, offline and always the same."""

import json
from collections.abc import AsyncIterator, Sequence
from pathlib import Path
from typing import Any

from app.ai.coach import Lesson
from app.ai.reteach import Brief, BriefGroup
from app.ai.sathi import Answer, Looking, Part, Tool, Turn, run_tool
from app.ai.sheets import BoxRead, Crop, PatternName, Reads
from app.domain.reteach import GroupDraft, ItemDraft, PackDraft, StepDraft, TaskDraft
from app.domain.rubric import LABELS, Marks
from app.schemas.check import DiagnosticQuestion
from app.schemas.practise import KeyMoment, RubricEvidence, RubricItem
from app.schemas.prove import GroupText, ReteachText, WorksheetText

SEED = Path(__file__).resolve().parents[2] / "fixtures" / "seed"


def _seed(name: str) -> Any:
    return json.loads((SEED / name).read_text(encoding="utf-8"))


class FakeSheetReader:
    """Whatever the photo shows, roll 7 "wrote" what roll 7 of the demo class wrote on that sheet.
    The demo class's unclear answers come back as two different reads. On a re-check, students get
    everything right except what the demo class still got wrong."""

    def __init__(self) -> None:
        self._tests: list[dict[str, Any]] = _seed("diagnostics.json")
        done = next(r for r in _seed("rechecks.json") if r["results"])
        self._still = {
            (r["misconceptionId"], student[-2:])
            for r in done["results"]
            for student in r["stillHoldingStudentIds"]
        }
        self._rechecks = {q["prompt"] for qs in _seed("recheckQuestions.json").values() for q in qs}

    def _test(self, question: DiagnosticQuestion) -> dict[str, Any]:
        for test in self._tests:
            if any(q["prompt"] == question.prompt for q in test["questions"]):
                return test
        return self._tests[0]

    async def read(self, roll: int, crops: Sequence[Crop]) -> tuple[Reads, Reads]:
        if crops[0].question.prompt in self._rechecks:
            reads = {c.question.number: self._recheck_box(roll, c.question) for c in crops}
            return reads, reads
        test = self._test(crops[0].question)
        student = f"{test['sectionId']}-{roll:02d}"
        answers = {
            a["questionNumber"]: a["answer"] for a in test["answers"] if a["studentId"] == student
        }
        unclear = {
            r["questionNumber"]: r["alternatives"]
            for r in test["lowConfidence"]
            if r["studentId"] == student
        }

        def box(number: int, second: bool) -> BoxRead:
            others = unclear.get(number, [])
            answer = others[0] if second and others else answers.get(number, "")
            return BoxRead(
                number=number,
                answer=answer,
                legible=True,
                alternatives=[] if second else others[1:],
            )

        numbers = [c.question.number for c in crops]
        return {n: box(n, False) for n in numbers}, {n: box(n, True) for n in numbers}

    def _recheck_box(self, roll: int, question: DiagnosticQuestion) -> BoxRead:
        wrong = (
            p.answer
            for p in question.predicted
            if (p.misconception_id, f"{roll:02d}") in self._still
        )
        return BoxRead(
            number=question.number,
            answer=next(wrong, question.correct_answer),
            legible=True,
            alternatives=[],
        )

    async def name_pattern(self, question: DiagnosticQuestion, answer: str) -> PatternName:
        for cluster in self._test(question)["unmatchedClusters"]:
            if (cluster["questionNumber"], cluster["answer"]) == (question.number, answer):
                return PatternName(
                    suggested_name=cluster.get("suggestedName", ""), note=cluster["note"]
                )
        return PatternName(
            suggested_name="", note="The cause is unclear. Ask one of these students to explain."
        )


class FakeCoach:
    """Marks every area 3, or 4 for misconceptions cleared, and quotes the teacher's first line."""

    async def mark(self, lesson: Lesson, wrong_quotes: Sequence[str] = ()) -> Marks:
        cleared = [e for e in lesson.events if e.change == "cleared"]
        first = next(t for t in lesson.turns if t.speaker == "teacher")
        return Marks(
            items=[
                RubricItem(
                    key=key,
                    label=label,
                    score=4 if key == "cleared" and cleared else 3,
                    comment="Sample mark: the AI coach is switched off on this computer.",
                    evidence=[RubricEvidence(t=first.t, quote=first.en)],
                )
                for key, label in LABELS.items()
            ],
            strength="Sample feedback: you opened with something for the class to answer.",
            next_step="Sample feedback: bring Mitu in by name in the first two minutes.",
            moments=[
                KeyMoment(
                    id="",
                    t=e.t,
                    type="breakthrough",
                    title=f"{e.persona_id.capitalize()} clears {e.misconception_id}",
                    description=f"{e.cause}.",
                    turn_id="",
                )
                for e in cleared
            ],
        )


SAMPLE = "Sample text: AI is switched off on this computer."
SAMPLE_BN = "নমুনা লেখা: এই কম্পিউটারে এআই বন্ধ আছে।"


class FakePackWriter:
    """A small pack that passes every check: one known move per step, sums with right answers."""

    async def draft(self, brief: Brief, problems: Sequence[str] = ()) -> PackDraft:
        moves = brief.moves or ["Talk it through"]

        def group(g: BriefGroup) -> GroupDraft:
            return GroupDraft(
                group_id=g.id,
                name=g.entry.title.en if g.entry else "Secure (already right)",
                focus=f"{g.entry.title.en} ({g.entry.id})." if g.entry else "Harder questions.",
                activity=SAMPLE,
                worksheet_title=f"Practice for {g.entry.id}" if g.entry else "Go further",
                instructions=SAMPLE,
                items=[
                    ItemDraft(prompt=f"1/{n} + 1/{n} = ?", answer=f"2/{n}", check=f"1/{n} + 1/{n}")
                    for n in (3, 5, 7, 9)
                ],
                stretch=None
                if g.entry
                else ItemDraft(prompt="1/2 + 1/3 = ?", answer="5/6", check="1/2 + 1/3"),
            )

        steps = [("Warm up", 0, 5), ("Group work", 5, 25), ("One more case", 25, 35)]
        return PackDraft(
            groups=[group(g) for g in brief.groups],
            lesson_plan=[
                StepDraft(
                    start_min=start,
                    end_min=end,
                    title=title,
                    move=moves[i % len(moves)],
                    description=SAMPLE,
                    teacher_says="চলো শুরু করি। (Let us start.)",
                    tasks=[TaskDraft(group_id=None, task=SAMPLE)],
                    materials=["Printed worksheets"],
                )
                for i, (title, start, end) in enumerate([*steps, ("Exit check", 35, 40)])
            ],
        )

    async def bangla(self, pack: ReteachText, problems: Sequence[str] = ()) -> ReteachText:
        return ReteachText(
            lesson_plan=[
                s.model_copy(
                    update={
                        "title": SAMPLE_BN,
                        "description": SAMPLE_BN,
                        "tasks": [t.model_copy(update={"task": SAMPLE_BN}) for t in s.tasks],
                    }
                )
                for s in pack.lesson_plan
            ],
            groups={i: GroupText(focus=SAMPLE_BN, activity=SAMPLE_BN) for i in pack.groups},
            worksheets={
                i: WorksheetText(title=SAMPLE_BN, instructions=SAMPLE_BN) for i in pack.worksheets
            },
        )


class FakeSathi:
    """Runs the first lookup the person's role has and reads out what came back."""

    async def answer(self, turns: Sequence[Turn], tools: Sequence[Tool]) -> AsyncIterator[Part]:
        yield "Let me look."
        yield Looking()
        result, _ = await run_tool(tools, tools[0].name, {})
        text = f"{SAMPLE} Here is what I looked up: {result[:300]}"
        yield text
        yield Answer(text)
