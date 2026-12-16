from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    SmallInteger,
    Text,
    false,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, TextArray, Timestamps, school_fk


def diagnostic_fk(primary_key: bool = False) -> Mapped[str]:
    return mapped_column(
        ForeignKey("diagnostics.id", ondelete="CASCADE"), primary_key=primary_key, index=True
    )


class Diagnostic(Timestamps, Base):
    __tablename__ = "diagnostics"
    __table_args__ = (
        CheckConstraint("status in ('draft', 'processing', 'completed', 'failed')", name="status"),
        CheckConstraint("kind in ('check', 'recheck')", name="kind"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    section_id: Mapped[str] = mapped_column(ForeignKey("sections.id"))
    # A re-check is printed, photographed and read like any other test, but never listed as one.
    kind: Mapped[str] = mapped_column(Text, default="check", server_default="check")
    topic: Mapped[str] = mapped_column(Text)
    title: Mapped[str] = mapped_column(Text)
    date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Text)
    sheets_uploaded: Mapped[int] = mapped_column(SmallInteger, default=0)
    recheck_id: Mapped[str | None] = mapped_column(Text)


class Question(Base):
    __tablename__ = "questions"

    diagnostic_id: Mapped[str] = diagnostic_fk(primary_key=True)
    number: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    prompt: Mapped[str] = mapped_column(Text)
    prompt_bn: Mapped[str] = mapped_column(Text)
    correct_answer: Mapped[str] = mapped_column(Text)
    predicted: Mapped[list[dict[str, str]]] = mapped_column(JSONB)  # [{misconceptionId, answer}]


class StudentAnswer(Base):
    __tablename__ = "student_answers"

    diagnostic_id: Mapped[str] = diagnostic_fk(primary_key=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("students.id"), primary_key=True)
    question_number: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    answer: Mapped[str] = mapped_column(Text)
    correct: Mapped[bool] = mapped_column(Boolean)
    confidence: Mapped[str] = mapped_column(Text)  # high | low
    # The teacher who checked a low-confidence read.
    confirmed_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))


class MisconceptionMatch(Base):
    __tablename__ = "misconception_matches"

    diagnostic_id: Mapped[str] = diagnostic_fk(primary_key=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("students.id"), primary_key=True)
    misconception_id: Mapped[str] = mapped_column(ForeignKey("misconceptions.id"), primary_key=True)
    position: Mapped[int] = mapped_column(SmallInteger)
    strength: Mapped[str] = mapped_column(Text)  # strong | possible
    evidence: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)


class LowConfidenceRead(Base):
    __tablename__ = "low_confidence_reads"

    diagnostic_id: Mapped[str] = diagnostic_fk(primary_key=True)
    student_id: Mapped[str] = mapped_column(ForeignKey("students.id"), primary_key=True)
    question_number: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    position: Mapped[int] = mapped_column(SmallInteger)
    read_as: Mapped[str] = mapped_column(Text)
    alternatives: Mapped[list[str]] = mapped_column(TextArray)
    reason: Mapped[str] = mapped_column(Text)
    resolved: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    crop_key: Mapped[str | None] = mapped_column(Text)  # the photographed answer box


class UnmatchedCluster(Base):
    __tablename__ = "unmatched_clusters"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    diagnostic_id: Mapped[str] = diagnostic_fk()
    position: Mapped[int] = mapped_column(SmallInteger)
    question_number: Mapped[int] = mapped_column(SmallInteger)
    answer: Mapped[str] = mapped_column(Text)
    student_ids: Mapped[list[str]] = mapped_column(TextArray)
    note: Mapped[str] = mapped_column(Text)
    suggested_name: Mapped[str | None] = mapped_column(Text)
    # The school's draft bank entry, once the teacher has named the pattern.
    bank_entry_id: Mapped[str | None] = mapped_column(
        ForeignKey("misconceptions.id", ondelete="SET NULL")
    )


class AnswerSheet(Timestamps, Base):
    """One photo. waiting -> read | failed. The photo is deleted after the school's chosen days."""

    __tablename__ = "answer_sheets"
    __table_args__ = (CheckConstraint("status in ('waiting', 'read', 'failed')", name="status"),)

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    diagnostic_id: Mapped[str] = diagnostic_fk()
    # From the QR code, or chosen by the teacher when the code could not be read.
    student_id: Mapped[str | None] = mapped_column(ForeignKey("students.id", ondelete="CASCADE"))
    object_key: Mapped[str | None] = mapped_column(Text)  # null once the photo is deleted
    status: Mapped[str] = mapped_column(Text, default="waiting")
    failure: Mapped[str | None] = mapped_column(Text)  # see pipeline/align.py and process.py


class JobEvent(Base):
    """Progress of reading a test, streamed to the browser. Cleared when a new run starts."""

    __tablename__ = "job_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    diagnostic_id: Mapped[str] = diagnostic_fk()
    kind: Mapped[str] = mapped_column(Text)  # progress | completed | failed
    stage: Mapped[int] = mapped_column(SmallInteger)  # index into PROCESSING_STAGES
    percent: Mapped[int] = mapped_column(SmallInteger)
    processed: Mapped[int] = mapped_column(SmallInteger)
    total: Mapped[int] = mapped_column(SmallInteger)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
