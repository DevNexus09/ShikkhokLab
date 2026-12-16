from fractions import Fraction

import pytest

from app.ai.eval_reteach import PACKS, STUDENTS, made_up_class
from app.domain.groups import Group
from app.domain.reteach import (
    GroupDraft,
    ItemDraft,
    PackDraft,
    StepDraft,
    TaskDraft,
    bangla_problems,
    broken_parts,
    build_pack,
    evaluate,
    is_verified,
    wrong_answers,
)
from app.schemas.prove import GroupText, LessonPlanStep, ReteachText, WorksheetText
from tests.seed_data import bank

GROUPS = [Group("g-fr-01", "FR-01", ["s-1"]), Group("g-secure", None, ["s-2"])]
MOVES = {"Same roti, more people"}
GOOD = ItemDraft(prompt="1/4 + 1/2 = ?", answer="3/4", check="1/4 + 1/2")


def group(group_id: str, *items: ItemDraft) -> GroupDraft:
    return GroupDraft(
        group_id=group_id,
        name="Roti sharers",
        focus="f",
        activity="a",
        worksheet_title="w",
        instructions="i",
        items=list(items),
        stretch=None,
    )


def step(start: int, end: int, move: str = "Same roti, more people") -> StepDraft:
    return StepDraft(
        start_min=start,
        end_min=end,
        title=f"Step {start}",
        move=move,
        description="d",
        teacher_says="",
        tasks=[TaskDraft(group_id=None, task="t")],
        materials=[],
    )


DRAFT = PackDraft(
    groups=[group("g-fr-01", GOOD), group("g-secure", GOOD)],
    lesson_plan=[step(0, 10), step(10, 40)],
)


@pytest.mark.parametrize(
    ("expression", "expected"),
    [
        ("1/4 + 1/2", Fraction(3, 4)),
        ("max(1/6, 1/8)", Fraction(1, 6)),
        ("0.1 + 0.2", Fraction(3, 10)),
        ("(3 - 1) * 5", Fraction(10)),
        ("1/0", None),
        ("2 ** 99999999", None),
        ("__import__('os')", None),
        ("max()", None),
        ("", None),
    ],
)
def test_only_plain_sums_are_worked_out(expression: str, expected: Fraction | None) -> None:
    assert evaluate(expression) == expected


@pytest.mark.parametrize(
    ("prompt", "answer", "check", "ok"),
    [
        ("1/4 + 1/2 = ?", "3/4", "1/4 + 1/2", True),
        ("Which is bigger, 1/6 or 1/8?", "1/6", "max(1/6, 1/8)", True),
        ("Write 35% as a decimal", "0.35", "35/100", True),
        ("Simplify 4:6", "2:3", "4/6", True),
        ("1/4 + 1/2 = ?", "2/6", "1/4 + 1/2", False),
        ("1/4 + 1/2 = ?", "5/7", "5/7", False),  # a check that only repeats the answer
        ("1/4 + 1/2 = ?", "3/4", "", False),
    ],
)
def test_a_worksheet_answer_must_follow_from_its_question(
    prompt: str, answer: str, check: str, ok: bool
) -> None:
    assert is_verified(ItemDraft(prompt=prompt, answer=answer, check=check)) is ok


def test_a_good_draft_becomes_a_pack() -> None:
    assert broken_parts(DRAFT, GROUPS, MOVES) == []
    assert wrong_answers(DRAFT) == []
    groups, lesson, worksheets = build_pack(DRAFT, GROUPS)
    assert [(g.id, g.misconception_id, g.student_ids) for g in groups] == [
        ("g-fr-01", "FR-01", ["s-1"]),
        ("g-secure", None, ["s-2"]),
    ]
    assert [s.id for s in lesson] == ["step-1", "step-2"]
    assert [w.id for w in worksheets] == ["ws-fr-01", "ws-secure"]
    assert worksheets[0].items[0].needs_review is None


@pytest.mark.parametrize(
    ("change", "said"),
    [
        ({"lesson_plan": [step(0, 10), step(12, 40)]}, "minute 10"),
        ({"lesson_plan": [step(0, 35)]}, "minute 40"),
        ({"lesson_plan": [step(0, 40, "A move I made up")]}, "not one of the moves"),
        ({"groups": [group("g-fr-01", GOOD)]}, "exactly one entry"),
        ({"groups": [group("g-fr-01"), group("g-secure", GOOD)]}, "no worksheet questions"),
    ],
)
def test_what_is_wrong_is_named(change: dict[str, object], said: str) -> None:
    assert said in " ".join(broken_parts(DRAFT.model_copy(update=change), GROUPS, MOVES))


def test_an_answer_that_stays_wrong_is_marked_for_the_teacher() -> None:
    wrong = ItemDraft(prompt="1/4 + 1/2 = ?", answer="2/6", check="1/4 + 1/2")
    draft = DRAFT.model_copy(
        update={"groups": [group("g-fr-01", GOOD, wrong), group("g-secure", GOOD)]}
    )
    assert len(wrong_answers(draft)) == 1
    items = build_pack(draft, GROUPS)[2][0].items
    assert [i.needs_review for i in items] == [None, True]


def text(title: str, group_id: str = "g-fr-01") -> ReteachText:
    return ReteachText(
        lesson_plan=[
            LessonPlanStep(
                id="step-1",
                start_min=0,
                end_min=40,
                title=title,
                move="m",
                description=title,
                tasks=[],
                materials=[],
            )
        ],
        groups={group_id: GroupText(focus=title, activity=title)},
        worksheets={"ws-fr-01": WorksheetText(title=title, instructions=title)},
    )


def test_a_bangla_rewrite_keeps_every_part_and_is_in_bangla() -> None:
    english = text("Which piece is bigger?")
    bangla = "কোন টুকরাটি বড়?"
    assert bangla_problems(text(bangla), english) == []
    assert bangla_problems(text(bangla, "g-other"), english)
    assert bangla_problems(english, english)


def test_the_quality_check_makes_the_same_sensible_classes_each_time() -> None:
    for number in range(PACKS):
        brief, groups = made_up_class(number, list(bank().values()))

        assert (brief, groups) == made_up_class(number, list(bank().values()))
        assert sum(g.students for g in brief.groups) == STUDENTS
        assert all(g.students for g in brief.groups) and brief.groups[-1].entry is None
