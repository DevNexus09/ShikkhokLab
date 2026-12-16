"""Running the service: who may see the admin console, answers kept for repeated requests, what
users tell us, and answers kept to check how well the app reads."""

from datetime import datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    LargeBinary,
    SmallInteger,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, Timestamps, school_fk


class PlatformAdmin(Base):
    """Our own staff. Added by command only (app/jobs/schools.py), never through the API."""

    __tablename__ = "platform_admins"

    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # The last authenticator code used, so that one seen over a shoulder does not work again.
    last_step: Mapped[int] = mapped_column(BigInteger, default=0, server_default="0")


class IdempotencyKey(Base):
    """The answer to a write, so a browser that lost it can ask again. See app/idempotency.py."""

    __tablename__ = "idempotency_keys"

    key: Mapped[str] = mapped_column(Text, primary_key=True)  # SHA-256 of session, path and key
    status: Mapped[int | None] = mapped_column(SmallInteger)  # null while the first is running
    body: Mapped[bytes | None] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )


class FeedbackReport(Timestamps, Base):
    """A problem or an idea, sent from inside the app."""

    __tablename__ = "feedback_reports"
    __table_args__ = (CheckConstraint("status in ('new', 'in-progress', 'done')", name="status"),)

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    page: Mapped[str] = mapped_column(Text)  # the path they were on
    version: Mapped[str] = mapped_column(Text)
    note: Mapped[str] = mapped_column(Text)
    screenshot_key: Mapped[str | None] = mapped_column(Text)  # null once the picture is deleted
    status: Mapped[str] = mapped_column(Text, default="new", server_default="new")


class LabelledAnswer(Base):
    """One answer box and what its teacher said it says. Kept only while the school's
    "quality-checks" consent stands; has no student, class or roll number."""

    __tablename__ = "labelled_answers"

    id: Mapped[str] = mapped_column(Text, primary_key=True)  # names the picture too
    school_id: Mapped[str] = school_fk()
    question: Mapped[dict[str, Any]] = mapped_column(JSONB)
    answer: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
