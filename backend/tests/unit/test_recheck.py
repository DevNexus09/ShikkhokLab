from app.domain.recheck import outcome
from app.schemas.check import DiagnosticTest, MisconceptionMatch, StudentAnswer
from tests.seed_data import recheck_template, rechecks
from tests.seed_data import tests as diagnostics

BEFORE = next(t for t in diagnostics() if t.id == "t-7a-fractions")
DONE = next(r for r in rechecks() if r.results)


def sat(students: list[str], holding: dict[str, list[str]]) -> DiagnosticTest:
    """Everyone in `students` answers all five questions, wrong on what they hold."""
    questions = recheck_template("fractions")
    matches = [
        MisconceptionMatch(student_id=s, misconception_id=m, strength="possible", evidence=[])
        for m, holders in holding.items()
        for s in holders
        if s in students
    ]
    held = {(x.student_id, x.misconception_id) for x in matches}
    return BEFORE.model_copy(
        update={
            "questions": questions,
            "matches": matches,
            "answers": [
                StudentAnswer(
                    student_id=s,
                    question_number=q.number,
                    answer="",
                    correct=all((s, p.misconception_id) not in held for p in q.predicted),
                    confidence="high",
                )
                for s in students
                for q in questions
            ],
        }
    )


CLASS = list(dict.fromkeys(a.student_id for a in BEFORE.answers))
STILL = {r.misconception_id: r.still_holding_student_ids for r in DONE.results}


def test_the_demo_class_gives_the_demo_results() -> None:
    found = outcome(BEFORE, sat(CLASS, STILL))

    assert found.results == DONE.results
    assert (found.students_checked, found.average_score_before) == (40, DONE.average_score_before)
    assert found.average_score_after == 93  # 14 of 200 answers wrong


def test_an_absent_student_is_neither_cleared_nor_holding() -> None:
    absent = "7A-02"  # held FR-01 before and after
    found = outcome(BEFORE, sat([s for s in CLASS if s != absent], STILL))

    fr01 = next(r for r in found.results if r.misconception_id == "FR-01")
    assert (found.students_checked, fr01.before, fr01.after) == (39, 13, 3)
    assert absent not in fr01.cleared_student_ids
