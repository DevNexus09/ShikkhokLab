from datetime import date
from typing import Any

from sqlalchemy import CheckConstraint, Date, ForeignKey, SmallInteger, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, Timestamps, school_fk


class ReCheck(Timestamps, Base):
    __tablename__ = "rechecks"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    test_id: Mapped[str] = mapped_column(ForeignKey("diagnostics.id"), unique=True)
    # The test its own sheets are printed and read as. Empty for the sample school's old ones.
    sheets_id: Mapped[str | None] = mapped_column(ForeignKey("diagnostics.id"), unique=True)
    date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Text)  # not-printed | printed | results-in
    questions: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    students_checked: Mapped[int] = mapped_column(SmallInteger)
    average_score_before: Mapped[int] = mapped_column(SmallInteger)
    average_score_after: Mapped[int] = mapped_column(SmallInteger)
    # Per-misconception before/after, worked out by domain/recheck.py from the two tests.
    results: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)


class ReteachPack(Timestamps, Base):
    __tablename__ = "reteach_packs"
    __table_args__ = (
        CheckConstraint("status in ('generating', 'ready', 'failed')", name="status"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    test_id: Mapped[str] = mapped_column(ForeignKey("diagnostics.id"), unique=True)
    status: Mapped[str] = mapped_column(Text, default="ready", server_default="ready")
    version: Mapped[int] = mapped_column(SmallInteger, default=1, server_default="1")  # +1 per edit
    title: Mapped[str] = mapped_column(Text)
    pack_date: Mapped[date] = mapped_column(Date)  # shown as createdAt
    groups: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    lesson_plan: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    worksheets: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    bn_text: Mapped[dict[str, Any] | None] = mapped_column(JSONB)  # "rewrite in simple Bangla"
