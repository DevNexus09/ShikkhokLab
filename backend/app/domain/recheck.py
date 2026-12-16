"""Before and after: what a class's re-check sheets say next to its first test."""

from collections.abc import Collection
from dataclasses import dataclass

from app.domain.check import average_score
from app.domain.groups import held_by_student
from app.schemas.check import DiagnosticTest
from app.schemas.prove import ReCheckResult


@dataclass(frozen=True)
class Outcome:
    students_checked: int
    average_score_before: int
    average_score_after: int
    results: list[ReCheckResult]


def outcome(before: DiagnosticTest, after: DiagnosticTest) -> Outcome:
    """Only students who sat the re-check count, so nobody is "cleared" by being absent."""
    sat = list(dict.fromkeys(a.student_id for a in after.answers))  # in roll order
    targets = dict.fromkeys(p.misconception_id for q in after.questions for p in q.predicted)
    results = [_result(target, sat, before, after) for target in targets]
    theirs = [a for a in before.answers if a.student_id in sat]
    return Outcome(
        students_checked=len(sat),
        average_score_before=average_score(before.model_copy(update={"answers": theirs})),
        average_score_after=average_score(after),
        results=sorted(results, key=lambda r: r.before, reverse=True),
    )


def _result(
    target: str, sat: Collection[str], before: DiagnosticTest, after: DiagnosticTest
) -> ReCheckResult:
    then, now = (
        [s for s in sat if target in held.get(s, ())]
        for held in (held_by_student(before), held_by_student(after))
    )
    return ReCheckResult(
        misconception_id=target,
        before=len(then),
        after=len(now),
        cleared_student_ids=[s for s in then if s not in now],
        still_holding_student_ids=now,
        new_student_ids=[s for s in now if s not in then],
    )
