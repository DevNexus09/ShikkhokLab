"""Writes the words of a reteach pack (contract A5) and its simple-Bangla version (A6). Claude gets
how many students are in each group, never who they are."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol

from app.ai.claude import ClaudeClient
from app.ai.sheets import OnUsage, Output, as_data, prompt_text
from app.domain.reteach import PackDraft
from app.schemas.bank import Misconception
from app.schemas.prove import GroupTask, GroupText, ReteachText, WorksheetText

PACK_PROMPT = "reteach.v1"
BANGLA_PROMPT = "bangla.v1"


@dataclass(frozen=True)
class BriefGroup:
    id: str
    students: int
    entry: Misconception | None  # None = the secure group


@dataclass(frozen=True)
class Brief:
    topic: str
    class_level: int
    groups: list[BriefGroup]

    @property
    def moves(self) -> list[str]:
        return [move.title for g in self.groups if g.entry for move in g.entry.clearing_moves]


class BanglaStep(Output):
    id: str
    title: str
    description: str
    tasks: list[str]
    materials: list[str]


class BanglaGroup(Output):
    id: str
    focus: str
    activity: str


class BanglaWorksheet(Output):
    id: str
    title: str
    instructions: str


class BanglaPack(Output):
    """Lists that carry their ids: structured output cannot have free dictionary keys."""

    lesson_plan: list[BanglaStep]
    groups: list[BanglaGroup]
    worksheets: list[BanglaWorksheet]


class PackWriter(Protocol):
    async def draft(self, brief: Brief, problems: Sequence[str] = ()) -> PackDraft:
        """`problems` is what was wrong with the last draft."""
        ...

    async def bangla(self, pack: ReteachText, problems: Sequence[str] = ()) -> ReteachText: ...


def _group(g: BriefGroup) -> str:
    if g.entry is None:
        return f"{g.id}: {g.students} students, nothing to clear (the secure group)"
    moves = "\n".join(
        f'  - "{move.title}": {move.description} Example: {move.example}'
        for move in g.entry.clearing_moves
    )
    return (
        f"{g.id}: {g.students} students hold {g.entry.id} {g.entry.title.en}\n"
        f"  What they think: {g.entry.description}\n"
        f"  Example: {g.entry.example_item} They write {g.entry.example_wrong_answer}, "
        f"the right answer is {g.entry.example_correct_answer}\n"
        f"  Moves that clear it:\n{moves or '  (none recorded yet)'}"
    )


def _again(problems: Sequence[str]) -> str:
    if not problems:
        return ""
    listed = "\n".join(f"- {p}" for p in problems)
    return f"\n\nYour last answer had these problems:\n{listed}\nWrite the whole answer again."


def describe(brief: Brief, problems: Sequence[str] = ()) -> str:
    groups = "\n\n".join(_group(g) for g in brief.groups)
    return (
        f"Topic: {brief.topic}, Class {brief.class_level}\n\n"
        f"<groups>\n{as_data(groups)}\n</groups>{_again(problems)}"
    )


def plain_text(pack: ReteachText) -> BanglaPack:
    """The part of the pack that gets rewritten."""
    return BanglaPack(
        lesson_plan=[
            BanglaStep(
                id=s.id,
                title=s.title,
                description=s.description,
                tasks=[t.task for t in s.tasks],
                materials=s.materials,
            )
            for s in pack.lesson_plan
        ],
        groups=[BanglaGroup(id=i, **dict(g)) for i, g in pack.groups.items()],
        worksheets=[BanglaWorksheet(id=i, **dict(w)) for i, w in pack.worksheets.items()],
    )


def merged(written: BanglaPack, pack: ReteachText) -> ReteachText:
    """The Bangla words in the pack's own shape: times, moves and groups come from the pack."""
    steps = {s.id: s for s in pack.lesson_plan}
    return ReteachText(
        lesson_plan=[
            steps[s.id].model_copy(
                update={
                    "title": s.title,
                    "description": s.description,
                    "materials": s.materials,
                    "tasks": [
                        GroupTask(group_id=t.group_id, task=task)
                        for t, task in zip(steps[s.id].tasks, s.tasks, strict=False)
                    ],
                }
            )
            for s in written.lesson_plan
            if s.id in steps
        ],
        groups={g.id: GroupText(focus=g.focus, activity=g.activity) for g in written.groups},
        worksheets={
            w.id: WorksheetText(title=w.title, instructions=w.instructions)
            for w in written.worksheets
        },
    )


class ClaudePackWriter:
    def __init__(self, client: ClaudeClient, on_usage: OnUsage) -> None:
        self._client = client
        self._on_usage = on_usage

    async def draft(self, brief: Brief, problems: Sequence[str] = ()) -> PackDraft:
        result = await self._client.parse(
            PACK_PROMPT,
            system=prompt_text(PACK_PROMPT),
            messages=[{"role": "user", "content": describe(brief, problems)}],
            output_model=PackDraft,
            effort="medium",
        )
        await self._on_usage(result.usage)
        return result.output

    async def bangla(self, pack: ReteachText, problems: Sequence[str] = ()) -> ReteachText:
        text = as_data(plain_text(pack).model_dump_json(by_alias=True))
        result = await self._client.parse(
            BANGLA_PROMPT,
            system=prompt_text(BANGLA_PROMPT),
            messages=[{"role": "user", "content": f"<pack>\n{text}\n</pack>{_again(problems)}"}],
            output_model=BanglaPack,
            effort="low",
        )
        await self._on_usage(result.usage)
        return merged(result.output, pack)
