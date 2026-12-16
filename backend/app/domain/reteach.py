"""Checks a drafted reteach pack (contract A5) and puts it together. The draft's words come from
Claude; who is in which group, the ids and whether an answer is right are decided here."""

import ast
import operator
import re
from collections.abc import Callable, Collection, Sequence
from fractions import Fraction

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.domain.equivalence import tidy, value
from app.domain.groups import Group
from app.schemas.prove import (
    GroupTask,
    LessonPlanStep,
    ReteachText,
    StudentGroup,
    Worksheet,
    WorksheetItem,
)

LESSON_MINUTES = 40


class _Draft(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class ItemDraft(_Draft):
    prompt: str
    answer: str
    check: str


class GroupDraft(_Draft):
    group_id: str
    name: str
    focus: str
    activity: str
    worksheet_title: str
    instructions: str
    items: list[ItemDraft]
    stretch: ItemDraft | None


class TaskDraft(_Draft):
    group_id: str | None
    task: str


class StepDraft(_Draft):
    start_min: int
    end_min: int
    title: str
    move: str
    description: str
    teacher_says: str
    tasks: list[TaskDraft]
    materials: list[str]


class PackDraft(_Draft):
    groups: list[GroupDraft]
    lesson_plan: list[StepDraft]


_OPERATORS: dict[type[ast.operator], Callable[[Fraction, Fraction], Fraction]] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
}
_CHOICES: dict[str, Callable[[list[Fraction]], Fraction]] = {"max": max, "min": min}
_NUMBER = re.compile(r"\d+(?:\.\d+)?")
_RATIO = re.compile(r"(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)")
ALWAYS_ALLOWED = {"10", "100"}  # place value and percentages


def evaluate(expression: str) -> Fraction | None:
    """The value of sums such as `1/2 + 1/3` or `max(1/6, 1/8)`, exactly. None if it is anything
    else: the text comes from a model, so nothing but these shapes is ever worked out."""

    def work(node: ast.AST) -> Fraction:
        match node:
            case ast.Expression(body=body):
                return work(body)
            case ast.Constant(value=int() | float() as number) if not isinstance(number, bool):
                return Fraction(str(number))
            case ast.BinOp(left=left, op=op, right=right) if type(op) in _OPERATORS:
                return _OPERATORS[type(op)](work(left), work(right))
            case ast.Call(func=ast.Name(id=name), args=args, keywords=[]) if (
                name in _CHOICES and args
            ):
                return _CHOICES[name]([work(a) for a in args])
        raise ValueError(expression)

    try:
        return work(ast.parse(expression.strip(), mode="eval"))
    except (SyntaxError, ValueError, ZeroDivisionError, RecursionError, MemoryError):
        return None


def _number(answer: str) -> Fraction | None:
    ratio = _RATIO.fullmatch(tidy(answer))
    if ratio and Fraction(ratio.group(2)):
        return Fraction(ratio.group(1)) / Fraction(ratio.group(2))
    return value(answer)


def is_verified(item: ItemDraft) -> bool:
    """Whether the sum in `check` is about this question and gives this answer."""
    used = set(_NUMBER.findall(item.check))
    if not used or not used <= set(_NUMBER.findall(tidy(item.prompt))) | ALWAYS_ALLOWED:
        return False
    worked_out = evaluate(item.check)
    return worked_out is not None and worked_out == _number(item.answer)


def wrong_answers(draft: PackDraft) -> list[str]:
    return [
        f'{g.group_id}: "{i.prompt}" has the answer "{i.answer}", but its check "{i.check}" does '
        "not give that answer using the numbers in the question"
        for g in draft.groups
        for i in [*g.items, *([g.stretch] if g.stretch else [])]
        if not is_verified(i)
    ]


def broken_parts(draft: PackDraft, groups: Sequence[Group], moves: Collection[str]) -> list[str]:
    """What makes a draft unusable, in words the model can act on."""
    ids = [g.id for g in groups]
    found = []
    if sorted(g.group_id for g in draft.groups) != sorted(ids):
        found.append(f"write exactly one entry in groups for each of: {', '.join(ids)}")
    found += [f"{g.group_id} has no worksheet questions" for g in draft.groups if not g.items]
    minute = 0
    for step in draft.lesson_plan:
        if step.start_min != minute or step.end_min <= step.start_min:
            found.append(f'"{step.title}" must start at minute {minute} and end after it starts')
        minute = step.end_min
        if moves and step.move not in moves:
            found.append(f'"{step.title}" uses "{step.move}", which is not one of the moves given')
        found += [
            f'"{step.title}" has a task for the unknown group {t.group_id}'
            for t in step.tasks
            if t.group_id is not None and t.group_id not in ids
        ]
    if minute != LESSON_MINUTES:
        found.append(f"the lesson must end at minute {LESSON_MINUTES}, not {minute}")
    return found


def _item(draft: ItemDraft) -> WorksheetItem:
    return WorksheetItem(
        prompt=draft.prompt,
        answer=draft.answer,
        needs_review=None if is_verified(draft) else True,
    )


def build_pack(
    draft: PackDraft, groups: Sequence[Group]
) -> tuple[list[StudentGroup], list[LessonPlanStep], list[Worksheet]]:
    written = {g.group_id: g for g in draft.groups}
    return (
        [
            StudentGroup(
                id=g.id,
                name=written[g.id].name,
                misconception_id=g.misconception_id,
                student_ids=g.student_ids,
                focus=written[g.id].focus,
                activity=written[g.id].activity,
            )
            for g in groups
        ],
        [
            LessonPlanStep(
                id=f"step-{n}",
                start_min=s.start_min,
                end_min=s.end_min,
                title=s.title,
                move=s.move,
                description=s.description,
                teacher_says=s.teacher_says or None,
                tasks=[GroupTask(group_id=t.group_id, task=t.task) for t in s.tasks],
                materials=s.materials,
            )
            for n, s in enumerate(draft.lesson_plan, start=1)
        ],
        [
            Worksheet(
                id=g.id.replace("g-", "ws-", 1),
                group_id=g.id,
                title=written[g.id].worksheet_title,
                instructions=written[g.id].instructions,
                items=[_item(i) for i in written[g.id].items],
                stretch=_item(stretch) if (stretch := written[g.id].stretch) else None,
            )
            for g in groups
        ],
    )


_BANGLA = re.compile(r"[ঀ-৿]")
_LATIN = re.compile(r"[A-Za-z]")


def _mostly_bangla(text: str) -> bool:
    """Names like "worksheet A" may stay in English, so half is enough."""
    return len(_BANGLA.findall(text)) >= len(_LATIN.findall(text))


def bangla_problems(text: ReteachText, pack: ReteachText) -> list[str]:
    """Why a Bangla rewrite cannot replace the pack's text: something is missing, added or still
    in English. `pack` is the same text in English."""
    found = []
    if [s.id for s in text.lesson_plan] != [s.id for s in pack.lesson_plan]:
        found.append("return every lesson step once, in the same order, with the same id")
    for before, after in zip(pack.lesson_plan, text.lesson_plan, strict=False):
        if len(before.tasks) != len(after.tasks) or len(before.materials) != len(after.materials):
            found.append(f"step {before.id} must keep the same number of tasks and materials")
    if text.groups.keys() != pack.groups.keys():
        found.append("return every group once, with the same id")
    if text.worksheets.keys() != pack.worksheets.keys():
        found.append("return every worksheet once, with the same id")
    words = [
        *(f"{s.title} {s.description}" for s in text.lesson_plan),
        *(f"{g.focus} {g.activity}" for g in text.groups.values()),
        *(f"{w.title} {w.instructions}" for w in text.worksheets.values()),
    ]
    found += [f'this is not in Bangla: "{w[:80]}"' for w in words if not _mostly_bangla(w)]
    return found
