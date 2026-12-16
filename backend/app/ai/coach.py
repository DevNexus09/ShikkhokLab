"""Marks a finished lesson against the rubric (contract A4)."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal, Protocol

from app.ai.claude import ClaudeClient
from app.ai.sheets import OnUsage, Output, as_data, prompt_text
from app.domain.rubric import LABELS, Marks
from app.schemas.bank import Misconception
from app.schemas.base import PersonaId, RubricKey
from app.schemas.practise import (
    KeyMoment,
    KnowledgeStateEvent,
    RubricEvidence,
    RubricItem,
    Score,
    TranscriptTurn,
)

COACH_PROMPT = "coach.v1"


class Evidence(Output):
    t: int
    quote: str


class Mark(Output):
    key: RubricKey
    score: Score
    comment: str
    evidence: list[Evidence]


class Moment(Output):
    t: int
    type: Literal["breakthrough", "missed-chance", "good-question", "left-out"]
    title: str
    description: str


class CoachResult(Output):
    items: list[Mark]
    strength: str
    next_step: str
    key_moments: list[Moment]


@dataclass(frozen=True)
class Lesson:
    """A finished rehearsal."""

    title: str
    duration_sec: int
    held: dict[PersonaId, Misconception]
    turns: list[TranscriptTurn]
    events: list[KnowledgeStateEvent]


class Coach(Protocol):
    async def mark(self, lesson: Lesson, wrong_quotes: Sequence[str] = ()) -> Marks:
        """`wrong_quotes`: quotes of an earlier try that nobody said."""
        ...


def _describe(lesson: Lesson, wrong_quotes: Sequence[str]) -> str:
    held = "\n".join(f"- {p}: {m.id} {m.title.en}. {m.description}" for p, m in lesson.held.items())
    said = "\n".join(
        f"[t={t.t}] {t.speaker}\n  en: {as_data(t.en)}\n  bn: {as_data(t.bn)}" for t in lesson.turns
    )
    changes = "\n".join(
        f"- t={e.t} {e.persona_id} {e.change} {e.misconception_id} ({e.cause})"
        for e in lesson.events
    )
    again = ""
    if wrong_quotes:
        listed = "\n".join(f"- {q}" for q in wrong_quotes)
        again = (
            "\n\nIn your last answer these quotes did not match the transcript line at the time "
            f"you gave:\n{listed}\nMark the lesson again and copy every quote exactly."
        )
    return (
        f"Lesson: {lesson.title}\nLength: {lesson.duration_sec} seconds\n\n"
        f"What each student believed at the start:\n{held or 'No misconceptions.'}\n\n"
        f"<transcript>\n{said}\n</transcript>\n\n"
        f"Changes of mind:\n{changes or 'None.'}{again}"
    )


class ClaudeCoach:
    def __init__(self, client: ClaudeClient, on_usage: OnUsage) -> None:
        self._client = client
        self._on_usage = on_usage

    async def mark(self, lesson: Lesson, wrong_quotes: Sequence[str] = ()) -> Marks:
        result = await self._client.parse(
            COACH_PROMPT,
            system=prompt_text(COACH_PROMPT),
            messages=[{"role": "user", "content": _describe(lesson, wrong_quotes)}],
            output_model=CoachResult,
            effort="high",
        )
        await self._on_usage(result.usage)
        return to_marks(result.output)


def to_marks(result: CoachResult) -> Marks:
    return Marks(
        items=[
            RubricItem(
                key=i.key,
                label=LABELS[i.key],
                score=i.score,
                comment=i.comment,
                evidence=[RubricEvidence(t=e.t, quote=e.quote) for e in i.evidence],
            )
            for i in result.items
        ],
        strength=result.strength,
        next_step=result.next_step,
        moments=[
            KeyMoment(id="", turn_id="", **k.model_dump()) for k in result.key_moments
        ],  # linked to their turns by rubric.linked_moments
    )
