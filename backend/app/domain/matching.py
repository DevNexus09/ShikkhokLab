"""Finds which students hold which misconception from their answers alone (port of buildTest.ts)."""

from collections.abc import Iterable

from app.domain.grading import shows
from app.schemas.check import (
    DiagnosticQuestion,
    MatchEvidence,
    MisconceptionMatch,
    StudentAnswer,
)

STRONG_EVIDENCE = 2  # seen on this many questions or more = strong; once = possible


def predicted_misconceptions(questions: Iterable[DiagnosticQuestion]) -> list[str]:
    """Every misconception the sheet can detect, in the order the questions first predict it."""
    return list(dict.fromkeys(p.misconception_id for q in questions for p in q.predicted))


def match_misconceptions(
    questions: list[DiagnosticQuestion],
    answers: list[StudentAnswer],
    student_ids: list[str],
    misconception_ids: list[str],
) -> list[MisconceptionMatch]:
    """A student holds a misconception when an answer means the same as its wrong answer."""
    by_key = {(a.student_id, a.question_number): a.answer for a in answers}
    matches: list[MisconceptionMatch] = []
    for student in student_ids:
        for misconception in misconception_ids:
            evidence = [
                MatchEvidence(
                    question_number=q.number,
                    student_answer=by_key[(student, q.number)],
                    predicted_answer=p.answer,
                )
                for q in questions
                for p in q.predicted
                if p.misconception_id == misconception
                and (student, q.number) in by_key
                and shows(q, by_key[(student, q.number)], p.answer)
            ]
            if evidence:
                strength = "strong" if len(evidence) >= STRONG_EVIDENCE else "possible"
                matches.append(
                    MisconceptionMatch(
                        student_id=student,
                        misconception_id=misconception,
                        strength=strength,
                        evidence=evidence,
                    )
                )
    return matches
