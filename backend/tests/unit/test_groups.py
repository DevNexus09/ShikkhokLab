"""Reteach groups: each student in exactly one, and the secure group holds nothing wrong."""

from app.domain.groups import (
    SECURE,
    Group,
    build_groups,
    held_by_student,
    move_problem,
    move_student,
)
from app.schemas.check import DiagnosticTest
from app.schemas.prove import ReteachPack, StudentGroup
from tests import seed_data

TESTS = [t for t in seed_data.tests() if t.answers]


def groups_of(test: DiagnosticTest) -> list[Group]:
    return build_groups(test, seed_data.bank())


def group(id: str, misconception_id: str | None, student: str) -> StudentGroup:
    return StudentGroup(
        id=id,
        name="",
        misconception_id=misconception_id,
        student_ids=[student],
        focus="",
        activity="",
    )


def test_each_student_is_in_exactly_one_group() -> None:
    for test in TESTS:
        placed = [s for g in groups_of(test) for s in g.student_ids]
        assert sorted(placed) == sorted({a.student_id for a in test.answers})


def test_secure_group_is_exactly_the_students_without_matches() -> None:
    for test in TESTS:
        held = held_by_student(test)
        for group in groups_of(test):
            for student in group.student_ids:
                if group.misconception_id is None:
                    assert student not in held
                else:
                    assert group.misconception_id in held[student]


def test_the_demo_class_has_14_roti_sharers() -> None:
    test = next(t for t in TESTS if t.id == "t-7a-fractions")
    sizes = {g.id: len(g.student_ids) for g in groups_of(test)}
    assert sizes["g-fr-01"] == 14
    assert sizes[SECURE] == 6


def test_moving_keeps_every_student_in_one_group() -> None:
    packs: list[ReteachPack] = seed_data.parse(list[ReteachPack], seed_data.raw("reteachPacks"))
    pack = next(p for p in packs if p.test_id == "t-7a-fractions")
    student = pack.groups[0].student_ids[0]
    moved = move_student(pack.groups, student, pack.groups[1].id)
    placed = [s for g in moved for s in g.student_ids]
    assert sorted(placed) == sorted(s for g in pack.groups for s in g.student_ids)
    assert student in moved[1].student_ids
    assert student not in moved[0].student_ids
    assert move_student(moved, student, pack.groups[1].id) == moved


def test_only_students_with_nothing_to_clear_join_the_secure_group() -> None:
    groups = [group("g-fr-01", "FR-01", "a"), group(SECURE, None, "b")]
    assert move_problem(groups, {"a": {"FR-01"}}, "a", SECURE)
    assert move_problem(groups, {"a": {"FR-01"}}, "b", "g-fr-01") is None
