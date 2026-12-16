"""Re-check logic (ports of getReCheckDraft and getProveResults)."""

from app.domain.check import summarize_test
from app.schemas.bank import Misconception
from app.schemas.check import DiagnosticQuestion, DiagnosticTest, TestSummary
from app.schemas.prove import ProveResults, ReCheck, ReCheckDraft, StudentMovement
from app.schemas.school import ClassSection, Student


def recheck_draft(
    test: DiagnosticTest,
    section: ClassSection,
    bank: dict[str, Misconception],
    template: list[DiagnosticQuestion],
) -> ReCheckDraft:
    """The 5-question sheet, offering only misconceptions it can detect that the test found."""
    found = {m.misconception_id for m in test.matches}
    questions = [q for q in template if any(p.misconception_id in found for p in q.predicted)]
    covered = {p.misconception_id for q in questions for p in q.predicted}
    return ReCheckDraft(
        test=summarize_test(test, section, bank),
        section=section,
        misconceptions=[m for m in bank.values() if m.id in covered],
        questions=questions,
    )


def prove_results(
    recheck: ReCheck,
    test: TestSummary,
    bank: dict[str, Misconception],
    students: dict[str, Student],
) -> ProveResults:
    """Who cleared, who still holds, and who newly holds each misconception, by roll number."""
    movements = []
    for result in recheck.results:
        movements += [
            StudentMovement(
                student=students[sid], misconception_id=result.misconception_id, status="cleared"
            )
            for sid in result.cleared_student_ids
        ]
        movements += [
            StudentMovement(
                student=students[sid],
                misconception_id=result.misconception_id,
                status="new" if sid in result.new_student_ids else "still",
            )
            for sid in result.still_holding_student_ids
        ]
    ids = {r.misconception_id for r in recheck.results}
    return ProveResults(
        recheck=recheck,
        test=test,
        misconceptions=[m for m in bank.values() if m.id in ids],
        movements=sorted(movements, key=lambda m: m.student.roll),
    )
