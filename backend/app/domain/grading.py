"""From two reads of every box to answers, matches and shared wrong answers. Pure logic."""

from collections.abc import Iterable
from dataclasses import dataclass

from app.domain.equivalence import normalize, same_answer, tidy, value
from app.schemas.check import DiagnosticQuestion, LowConfidenceRead, StudentAnswer

MAX_ANSWER = 100  # letters; the same limit as for answers typed by a teacher
MIN_CLUSTER = 3  # this many students with the same unexpected wrong answer make a pattern


@dataclass(frozen=True)
class Read:
    answer: str
    legible: bool
    alternatives: list[str]


@dataclass(frozen=True)
class Cluster:
    question_number: int
    answer: str
    student_ids: list[str]


def is_correct(question: DiagnosticQuestion, answer: str) -> bool:
    return same_answer(answer, question.correct_answer)


def shows(question: DiagnosticQuestion, answer: str, predicted: str) -> bool:
    """Whether an answer is the wrong answer a misconception predicts. If that wrong answer has
    the same value as the right one (2/4 for 1/2), only the same writing counts."""
    if same_answer(predicted, question.correct_answer):
        return normalize(answer) == normalize(predicted)
    return same_answer(answer, predicted)


def grade(
    student_id: str, question: DiagnosticQuestion, first: Read, second: Read
) -> tuple[StudentAnswer, LowConfidenceRead | None]:
    """High confidence only when both reads are legible and mean the same."""
    answer = tidy(first.answer)[:MAX_ANSWER]
    agree = same_answer(first.answer, second.answer)
    sure = agree and first.legible and second.legible
    graded = StudentAnswer(
        student_id=student_id,
        question_number=question.number,
        answer=answer,
        correct=is_correct(question, answer),
        confidence="high" if sure else "low",
    )
    if sure:
        return graded, None
    others: list[str] = []
    for other in (second.answer, *first.alternatives, *second.alternatives):
        other = tidy(other)
        if other and not any(same_answer(other, x) for x in (answer, *others)):
            others.append(other)
    return graded, LowConfidenceRead(
        student_id=student_id,
        question_number=question.number,
        read_as=answer,
        alternatives=others,
        reason="The writing is hard to read." if agree else "The two reads disagree.",
    )


def find_clusters(
    questions: Iterable[DiagnosticQuestion], answers: list[StudentAnswer]
) -> list[Cluster]:
    """Wrong answers no misconception predicts, given by at least 3 students, most common first."""
    found: list[Cluster] = []
    for q in questions:
        groups: dict[object, list[StudentAnswer]] = {}
        for a in answers:
            if (
                a.question_number != q.number
                or a.correct
                or not a.answer
                or any(shows(q, a.answer, p.answer) for p in q.predicted)
            ):
                continue
            number = value(a.answer)
            groups.setdefault(normalize(a.answer) if number is None else number, []).append(a)
        found += [
            Cluster(q.number, group[0].answer, [a.student_id for a in group])
            for group in groups.values()
            if len(group) >= MIN_CLUSTER
        ]
    return sorted(found, key=lambda c: len(c.student_ids), reverse=True)
