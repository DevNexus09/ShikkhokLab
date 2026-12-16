"""Sorts a tested class into reteach groups: one per misconception, plus a "secure" group."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass

from app.schemas.check import DiagnosticTest
from app.schemas.prove import StudentGroup

SECURE = "g-secure"


@dataclass(frozen=True)
class Group:
    id: str
    misconception_id: str | None  # None = the secure group
    student_ids: list[str]


def group_id(misconception_id: str) -> str:
    return f"g-{misconception_id.lower()}"


def held_by_student(test: DiagnosticTest) -> dict[str, set[str]]:
    held: dict[str, set[str]] = {}
    for match in test.matches:
        held.setdefault(match.student_id, set()).add(match.misconception_id)
    return held


def build_groups(test: DiagnosticTest, bank_order: Iterable[str]) -> list[Group]:
    """Every student who sat the test is in exactly one group. Someone with two misconceptions
    starts with the one that comes first in the bank, where earlier entries are the foundations of
    later ones."""
    held = held_by_student(test)
    members: dict[str | None, list[str]] = {m: [] for m in bank_order}
    members[None] = []
    for student in dict.fromkeys(a.student_id for a in test.answers):
        mine = held.get(student, set())
        members[next((m for m in members if m in mine), None)].append(student)
    return [
        Group(id=group_id(m) if m else SECURE, misconception_id=m, student_ids=students)
        for m, students in members.items()
        if students
    ]


def move_problem(
    groups: list[StudentGroup], held: Mapping[str, set[str]], student_id: str, to_group_id: str
) -> str | None:
    """Why this student cannot go to that group, or None. The teacher knows the class, so any
    misconception group is allowed; the secure group is only for students with nothing to clear."""
    target = next((g for g in groups if g.id == to_group_id), None)
    if target is not None and target.misconception_id is None and held.get(student_id):
        return "This student still holds a misconception, so they cannot join the secure group."
    return None


def move_student(
    groups: list[StudentGroup], student_id: str, to_group_id: str
) -> list[StudentGroup]:
    """The same groups with the student in `to_group_id` and nowhere else."""
    moved = []
    for g in groups:
        if g.id == to_group_id and student_id in g.student_ids:
            return groups
        ids = [s for s in g.student_ids if s != student_id]
        moved.append(
            g.model_copy(update={"student_ids": [*ids, student_id] if g.id == to_group_id else ids})
        )
    return moved
