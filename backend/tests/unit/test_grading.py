import pytest

from app.domain.grading import Read, find_clusters, grade, shows
from app.domain.matching import match_misconceptions, predicted_misconceptions
from app.schemas.check import DiagnosticQuestion, DiagnosticTest, StudentAnswer
from tests import seed_data

QUESTION = DiagnosticQuestion.model_validate(
    {
        "number": 2,
        "prompt": "1/2 + 1/3 = ?",
        "promptBn": "",
        "correctAnswer": "5/6",
        "predicted": [{"misconceptionId": "FR-02", "answer": "2/5"}],
    }
)


def read(answer: str, legible: bool = True, *alternatives: str) -> Read:
    return Read(answer, legible, list(alternatives))


def test_two_reads_that_mean_the_same_are_sure() -> None:
    answer, doubt = grade("s", QUESTION, read("১০/১২"), read("10/12"))

    assert (answer.answer, answer.correct, answer.confidence) == ("10/12", True, "high")
    assert doubt is None


def test_two_reads_that_differ_are_for_the_teacher() -> None:
    answer, doubt = grade("s", QUESTION, read("2/5", True, "2/6"), read("2/3", True, "4/10"))

    assert (answer.answer, answer.confidence) == ("2/5", "low")
    assert doubt and (doubt.read_as, doubt.alternatives) == ("2/5", ["2/3", "2/6"])


def test_unreadable_writing_is_for_the_teacher_even_when_both_reads_agree() -> None:
    _, doubt = grade("s", QUESTION, read("2/5", False), read("2/5"))

    assert doubt and doubt.reason == "The writing is hard to read."


def test_an_empty_box_is_a_sure_wrong_answer() -> None:
    answer, doubt = grade("s", QUESTION, read(""), read(" "))

    assert (answer.answer, answer.correct, doubt) == ("", False, None)


def test_predicted_answer_with_the_right_value_needs_the_same_writing() -> None:
    simplest = QUESTION.model_copy(update={"correct_answer": "1/2"})

    assert shows(simplest, "2/4", "2/4")
    assert not shows(simplest, "1/2", "2/4")
    assert shows(QUESTION, "4/10", "2/5")


def test_three_students_make_a_pattern_and_two_do_not() -> None:
    def answers(*given: str) -> list[StudentAnswer]:
        return [
            StudentAnswer(
                student_id=f"s{i}", question_number=2, answer=a, correct=False, confidence="high"
            )
            for i, a in enumerate(given)
        ]

    found = find_clusters([QUESTION], answers("1/6", "2/12", "1/6", "7", "7", "", "", "", "2/5"))

    assert [(c.answer, c.student_ids) for c in found] == [("1/6", ["s0", "s1", "s2"])]


@pytest.mark.parametrize("test", seed_data.tests(), ids=lambda t: t.id)
def test_demo_classes_give_the_stored_matches_and_patterns(test: DiagnosticTest) -> None:
    students = list(dict.fromkeys(a.student_id for a in test.answers))
    ids = predicted_misconceptions(test.questions)

    assert match_misconceptions(test.questions, test.answers, students, ids) == test.matches
    found = {
        (c.question_number, c.answer): c.student_ids
        for c in find_clusters(test.questions, test.answers)
    }
    for stored in test.unmatched_clusters:
        assert found[(stored.question_number, stored.answer)] == stored.student_ids
