"""Starting, teaching and ending a rehearsal. The messages sent over the live connection are at the
bottom; src/services/liveHttp.ts has the same ones."""

from typing import Annotated, Literal

from pydantic import Field

from app.schemas.base import PersonaId, Schema, Topic
from app.schemas.practise import ClassMove, KnowledgeStateEvent, Mode, Speaker, TranscriptTurn

Difficulty = Literal["cooperative", "typical", "difficult"]
CoachStatus = Literal["live", "pending", "ready", "failed"]
Minutes = Literal[5, 10, 15]
MAX_SAID = 500


class NewLesson(Schema):
    topic: Topic
    seats: dict[PersonaId, Annotated[str, Field(min_length=1, max_length=40)]]
    mode: Mode
    difficulty: Difficulty
    minutes: Minutes
    based_on_test_id: Annotated[str, Field(max_length=80)] | None = None


class Lesson(Schema):
    """A rehearsal from its start until the coach's marks are in."""

    id: str
    topic: Topic
    seats: dict[PersonaId, str]
    mode: Mode
    minutes: Minutes
    coach_status: CoachStatus
    notice: str | None = None  # when the lesson is not quite what was asked for


class LiveAddress(Schema):
    """Where to open the live connection. Works for a minute, for this lesson only."""

    url: str


# ---------------------------------------------------------------- From the browser


class Say(Schema):
    type: Literal["teacher_text"]
    key: Annotated[str, Field(min_length=1, max_length=40)]  # so a line sent twice counts once
    bn: Annotated[str, Field(min_length=1, max_length=MAX_SAID)]
    en: Annotated[str, Field(min_length=1, max_length=MAX_SAID)]
    move: ClassMove | None = None


class AudioStart(Schema):
    """Then binary messages with 16 kHz 16-bit mono sound, then audio_end."""

    type: Literal["audio_start"]


class AudioEnd(Schema):
    type: Literal["audio_end"]


ClientMessage = Annotated[Say | AudioStart | AudioEnd, Field(discriminator="type")]


# ---------------------------------------------------------------- To the browser


class Ready(Schema):
    """First message on every connection: where the lesson stands."""

    type: Literal["ready"] = "ready"
    elapsed: int
    last_key: str
    turns: list[TranscriptTurn]
    events: list[KnowledgeStateEvent]


class PartialTranscript(Schema):
    type: Literal["partial_transcript"] = "partial_transcript"
    text: str


class TeacherTurn(Schema):
    """Sent at once, and again with the same turn id when it is saved and its English is known."""

    type: Literal["teacher_turn"] = "teacher_turn"
    turn: TranscriptTurn
    key: str
    saved: bool
    move: ClassMove | None = None


class StudentTurn(Schema):
    type: Literal["student_turn"] = "student_turn"
    turn: TranscriptTurn
    typing_ms: int
    event: KnowledgeStateEvent | None = None
    note: str | None = None


class Note(Schema):
    type: Literal["note"] = "note"
    text: str


class Audio(Schema):
    type: Literal["audio"] = "audio"
    speaker: Speaker
    mp3: str  # base64


class LiveError(Schema):
    type: Literal["error"] = "error"
    code: str
    message: str


ServerMessage = Ready | PartialTranscript | TeacherTurn | StudentTurn | Note | Audio | LiveError
