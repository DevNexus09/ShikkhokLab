"""Plays the five simulated students for one turn (contract A3)."""

import asyncio
import json
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Literal, Protocol

from app.ai.claude import AIUnavailable, ClaudeClient, build_client
from app.ai.sheets import OnUsage, Output, as_data, prompt_text
from app.config import Settings
from app.domain.classroom_engine import SimState
from app.schemas.bank import Misconception, Persona
from app.schemas.live import Difficulty
from app.schemas.practise import ClassMove, TranscriptTurn

TURN_PROMPT = "classroom_turn.v1"
TURNS_SHOWN = 12
TURN_SECONDS = 12  # then the scripted students answer: a class cannot wait longer


class StudentLine(Output):
    persona: str
    bn: str
    en: str


class StateChange(Output):
    persona: str
    misconception_id: str
    to: Literal["wavering", "cleared"]
    cause: str


class TurnResult(Output):
    teacher_en: str
    move: ClassMove | None
    addressed: str | None
    flag: Literal["none", "off_topic", "unsafe"]
    replies: list[StudentLine]
    proposals: list[StateChange]


@dataclass(frozen=True)
class Room:
    """What stays the same for a whole lesson."""

    personas: Sequence[Persona]
    bank: Sequence[Misconception]  # every entry of the topic, so lessons share one cached prompt
    difficulty: Difficulty


class Students(Protocol):
    async def react(
        self, room: Room, sim: SimState, turns: Sequence[TranscriptTurn], move: ClassMove | None
    ) -> TurnResult:
        """The class's reaction to the last turn, which is the teacher's."""
        ...


def _system(room: Room) -> str:
    """Must be the same text on every call of a lesson, or nothing is read from the cache."""
    personas = [
        p.model_dump(
            by_alias=True,
            include={"id", "name", "traits", "voice_note", "speaks_when", "sample_lines"},
        )
        for p in room.personas
    ]
    bank = [
        b.model_dump(
            by_alias=True,
            include={"id", "title", "description", "ai_behaviour", "clearing_moves"}
            | {"example_item", "example_wrong_answer", "example_correct_answer"},
        )
        for b in room.bank
    ]
    return (
        f"{prompt_text(TURN_PROMPT)}\n\n<students>\n{json.dumps(personas, ensure_ascii=False)}\n"
        f"</students>\n\n<misconceptions>\n{json.dumps(bank, ensure_ascii=False)}\n"
        "</misconceptions>"
    )


def _now(room: Room, sim: SimState, turns: Sequence[TranscriptTurn], move: ClassMove | None) -> str:
    states = "\n".join(
        f"- {p}: {s.knowledge} {s.misconception_id}" if s.misconception_id else f"- {p}: none"
        for p, s in sim.students.items()
    )
    *earlier, teacher = turns[-TURNS_SHOWN - 1 :]
    said = "\n".join(f"{t.speaker}: {as_data(t.bn)}" for t in earlier) or "(the lesson is starting)"
    chosen = f"\nThe teacher picked the move `{move}` for this line." if move else ""
    return (
        f"Class: {room.difficulty}\n\nWhat each student thinks now:\n{states}\n\n"
        f"<lesson_so_far>\n{said}\n</lesson_so_far>\n\n"
        f"<teacher_says>\n{as_data(teacher.bn)}\n</teacher_says>{chosen}"
    )


class ClaudeStudents:
    """shortcut: the whole turn is awaited, not streamed, so every line is checked before anyone
    sees it; stream and check line by line if measured replies are too slow."""

    def __init__(self, client: ClaudeClient, on_usage: OnUsage) -> None:
        self._client = client
        self._on_usage = on_usage

    async def react(
        self, room: Room, sim: SimState, turns: Sequence[TranscriptTurn], move: ClassMove | None
    ) -> TurnResult:
        try:
            async with asyncio.timeout(TURN_SECONDS):
                result = await self._client.parse(
                    TURN_PROMPT,
                    system=_system(room),
                    messages=[{"role": "user", "content": _now(room, sim, turns, move)}],
                    output_model=TurnResult,
                    effort="low",
                )
        except TimeoutError as exc:
            raise AIUnavailable("the students took too long") from exc
        await self._on_usage(result.usage)
        return result.output


def students_for(settings: Settings) -> Callable[[OnUsage], Students | None]:
    """None when LLM_MODE=fake: then the scripted class answers, as in the offline demo."""
    if settings.llm_mode == "fake":
        return lambda _: None
    key = settings.anthropic_api_key
    client = build_client(settings.llm_mode, key.get_secret_value() if key else None)
    return lambda on_usage: ClaudeStudents(client, on_usage)
