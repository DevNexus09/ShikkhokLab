"""Checks the coach's marks in plain code: every area marked once, every quote really said."""

from collections.abc import Sequence
from dataclasses import dataclass

from app.domain.numbers import mean, round1
from app.schemas.base import RubricKey
from app.schemas.practise import CoachScore, KeyMoment, RubricEvidence, RubricItem, TranscriptTurn

LABELS: dict[RubricKey, str] = {
    "questions": "Questions asked",
    "inclusion": "Inclusion of all students",
    "cleared": "Misconceptions cleared",
    "checking": "Checking for understanding",
    "clarity": "Clarity",
}


class InvalidMarks(Exception):
    """The marks cannot be used at all."""


@dataclass(frozen=True)
class Marks:
    """What the coach wrote, not checked yet. A key moment has no id or turn id of its own."""

    items: list[RubricItem]
    strength: str
    next_step: str
    moments: list[KeyMoment]


def wrong_quotes(items: Sequence[RubricItem], turns: Sequence[TranscriptTurn]) -> list[str]:
    said = {t.t: t for t in turns}
    return [e.quote for i in items for e in i.evidence if not _was_said(e, said)]


def _was_said(evidence: RubricEvidence, said: dict[int, TranscriptTurn]) -> bool:
    turn = said.get(evidence.t)
    quote = evidence.quote.strip()
    return turn is not None and bool(quote) and (quote in turn.en or quote in turn.bn)


def final_score(marks: Marks, turns: Sequence[TranscriptTurn]) -> CoachScore:
    """The score to save: areas in a fixed order, unsupported quotes dropped, the average worked out
    here rather than by the coach."""
    if sorted(i.key for i in marks.items) != sorted(LABELS):
        raise InvalidMarks(
            f"expected each of {list(LABELS)} once, got {[i.key for i in marks.items]}"
        )
    said = {t.t: t for t in turns}
    by_key = {i.key: i for i in marks.items}
    items = [
        by_key[key].model_copy(
            update={
                "label": label,
                "evidence": [e for e in by_key[key].evidence if _was_said(e, said)],
            }
        )
        for key, label in LABELS.items()
    ]
    return CoachScore(
        overall=round1(mean([i.score for i in items])),
        items=items,
        strength=marks.strength,
        next_step=marks.next_step,
    )


def linked_moments(
    session_id: str, marks: Marks, turns: Sequence[TranscriptTurn]
) -> list[KeyMoment]:
    """Key moments tied to the turn at their time, in order; others are left out."""
    said = {t.t: t.id for t in turns}
    real = sorted({k.t: k for k in marks.moments if k.t in said}.values(), key=lambda k: k.t)
    return [
        k.model_copy(update={"id": f"km-{session_id}-{k.t}", "turn_id": said[k.t]}) for k in real
    ]
