from typing import Any

from sqlalchemy import Float, ForeignKey, SmallInteger, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, Timestamps


class Misconception(Timestamps, Base):
    """A bank entry. school_id null = the shared bank; set = a school's own draft entry."""

    __tablename__ = "misconceptions"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str | None] = mapped_column(ForeignKey("schools.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(SmallInteger, default=0)
    topic: Mapped[str] = mapped_column(Text, index=True)
    title: Mapped[dict[str, str]] = mapped_column(JSONB)
    description: Mapped[str] = mapped_column(Text)
    detection_rule: Mapped[str] = mapped_column(Text)
    example_item: Mapped[str] = mapped_column(Text)
    example_wrong_answer: Mapped[str] = mapped_column(Text)
    example_correct_answer: Mapped[str] = mapped_column(Text)
    ai_behaviour: Mapped[dict[str, Any]] = mapped_column(JSONB)
    clearing_moves: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    nctb: Mapped[dict[str, Any]] = mapped_column(JSONB)
    prevalence: Mapped[float] = mapped_column(Float)


class Persona(Base):
    """A simulated student. Content, shared by all schools."""

    __tablename__ = "personas"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    position: Mapped[int] = mapped_column(SmallInteger, default=0)
    data: Mapped[dict[str, Any]] = mapped_column(JSONB)  # the Persona type minus id
