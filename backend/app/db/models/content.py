from typing import Any

from sqlalchemy import BigInteger, Boolean, Float, ForeignKey, Index, Integer, SmallInteger, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, Timestamps, school_fk


class SheetTemplate(Base):
    """Printed question sets, for a 10-question check and a 5-question re-check per topic."""

    __tablename__ = "sheet_templates"

    topic: Mapped[str] = mapped_column(Text, primary_key=True)
    kind: Mapped[str] = mapped_column(Text, primary_key=True)  # check | recheck
    questions: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)


class Notification(Timestamps, Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(SmallInteger, default=0)
    title: Mapped[str] = mapped_column(Text)
    # The sample school's fixed "2h ago"; empty = worked out from created_at.
    time_label: Mapped[str] = mapped_column(Text, default="")
    unread: Mapped[bool] = mapped_column(Boolean, default=True)


class SchoolSnapshot(Timestamps, Base):
    """Stored figures the mock invents (principal stats, trends). Only the sample school has them;
    for real schools they are computed."""

    __tablename__ = "school_snapshots"

    school_id: Mapped[str] = mapped_column(
        ForeignKey("schools.id", ondelete="CASCADE"), primary_key=True
    )
    key: Mapped[str] = mapped_column(Text, primary_key=True)
    data: Mapped[Any] = mapped_column(JSONB)


class AppContent(Timestamps, Base):
    """App-wide content: classroom script, Sathi scripts, help snippets."""

    __tablename__ = "app_content"

    key: Mapped[str] = mapped_column(Text, primary_key=True)
    data: Mapped[Any] = mapped_column(JSONB)


class AiCall(Timestamps, Base):
    """What each call to Claude or Google cost. services/budget.py adds them up."""

    __tablename__ = "ai_calls"
    __table_args__ = (Index("ix_ai_calls_school_month", "school_id", "created_at"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    school_id: Mapped[str] = school_fk()
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    feature: Mapped[str] = mapped_column(Text)  # with the prompt version, e.g. read_box.v1
    model: Mapped[str] = mapped_column(Text)
    input_tokens: Mapped[int] = mapped_column(Integer)
    output_tokens: Mapped[int] = mapped_column(Integer)
    cache_read_tokens: Mapped[int] = mapped_column(Integer)
    cost_usd: Mapped[float] = mapped_column(Float)
    latency_ms: Mapped[int] = mapped_column(Integer)
    stop_reason: Mapped[str | None] = mapped_column(Text)
