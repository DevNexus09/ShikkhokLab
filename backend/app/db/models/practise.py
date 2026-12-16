from datetime import date, datetime
from typing import Any

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, SmallInteger, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, TextArray, Timestamps, school_fk


def session_fk(primary_key: bool = False) -> Mapped[str]:
    return mapped_column(
        ForeignKey("practice_sessions.id", ondelete="CASCADE"),
        primary_key=primary_key,
        index=True,
    )


class PracticeSession(Timestamps, Base):
    __tablename__ = "practice_sessions"
    __table_args__ = (
        CheckConstraint(
            "coach_status in ('live', 'pending', 'ready', 'failed')", name="coach_status"
        ),
        CheckConstraint("coach_status <> 'ready' or coach_score is not null", name="scored"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    based_on_test_id: Mapped[str | None] = mapped_column(ForeignKey("diagnostics.id"))
    title: Mapped[str] = mapped_column(Text)
    topic: Mapped[str] = mapped_column(Text)
    misconception_ids: Mapped[list[str]] = mapped_column(TextArray)
    persona_ids: Mapped[list[str]] = mapped_column(TextArray)
    date: Mapped[date] = mapped_column(Date)
    duration_sec: Mapped[int] = mapped_column(Integer)
    mode: Mapped[str] = mapped_column(Text)  # voice | text
    # live (being taught) -> pending (the coach is marking it) -> ready, or failed
    coach_status: Mapped[str] = mapped_column(Text, server_default="ready")
    # Written once by the coach: overall, items[], strength, nextStep.
    coach_score: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    # A lesson being taught: the classroom's state, its difficulty, and who is connected.
    live: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    mentor_status: Mapped[str] = mapped_column(Text, default="not-shared")
    mentor_score: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    share_note: Mapped[str | None] = mapped_column(Text)


class TranscriptTurn(Base):
    __tablename__ = "transcript_turns"

    session_id: Mapped[str] = session_fk(primary_key=True)
    position: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    id: Mapped[str] = mapped_column(Text, unique=True)
    t: Mapped[int] = mapped_column(Integer)
    speaker: Mapped[str] = mapped_column(Text)
    bn: Mapped[str] = mapped_column(Text)
    en: Mapped[str] = mapped_column(Text)
    misconception_id: Mapped[str | None] = mapped_column(Text)


class KnowledgeEvent(Base):
    __tablename__ = "knowledge_events"

    session_id: Mapped[str] = session_fk(primary_key=True)
    position: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    t: Mapped[int] = mapped_column(Integer)
    persona_id: Mapped[str] = mapped_column(Text)
    misconception_id: Mapped[str] = mapped_column(Text)
    change: Mapped[str] = mapped_column(Text)
    cause: Mapped[str] = mapped_column(Text)


class KeyMoment(Base):
    __tablename__ = "key_moments"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    session_id: Mapped[str] = session_fk()
    position: Mapped[int] = mapped_column(SmallInteger)
    t: Mapped[int] = mapped_column(Integer)
    type: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text)
    turn_id: Mapped[str] = mapped_column(Text)


class MentorComment(Base):
    __tablename__ = "mentor_comments"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    session_id: Mapped[str] = session_fk()
    position: Mapped[int] = mapped_column(SmallInteger)
    key_moment_id: Mapped[str | None] = mapped_column(Text)
    t: Mapped[int | None] = mapped_column(Integer)
    mentor_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    text: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
