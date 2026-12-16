from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    SmallInteger,
    Text,
    UniqueConstraint,
    false,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB, TextArray, Timestamps, school_fk

ROLES = ("teacher", "newTeacher", "mentor", "principal")


class School(Timestamps, Base):
    __tablename__ = "schools"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    # isDemo, newTeacherTargetSessions, deletePhotosAfterDays, aiMonthlyBudgetUsd, and the
    # switches in services/switches.py
    settings: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    # Set when the school asks to leave; the daily job erases it 30 days later.
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class User(Timestamps, Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text)
    name_bn: Mapped[str] = mapped_column(Text)
    subject: Mapped[str] = mapped_column(Text)
    years_teaching: Mapped[int] = mapped_column(SmallInteger)
    designation: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text, unique=True)  # lower case
    # Until confirmed, the email may belong to someone else: no password reset through it.
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    phone: Mapped[str | None] = mapped_column(Text, unique=True)  # +8801XXXXXXXXX
    password_hash: Mapped[str | None] = mapped_column(Text)
    preferences: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, server_default=text("'{}'")
    )
    # The role and school name typed at sign-up, shown again in onboarding.
    signup: Mapped[dict[str, str] | None] = mapped_column(JSONB)


class Membership(Timestamps, Base):
    """A user's role in a school. One user may belong to several schools."""

    __tablename__ = "memberships"
    __table_args__ = (CheckConstraint(f"role in {ROLES}", name="role"),)

    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    school_id: Mapped[str] = mapped_column(
        ForeignKey("schools.id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[str] = mapped_column(Text)
    # May change school settings and record consent, on top of what the role allows.
    is_admin: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    mentor_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    # Sections the teacher says they teach; may include ones not set up in the app yet.
    section_ids: Mapped[list[str]] = mapped_column(TextArray, default=list)
    position: Mapped[int] = mapped_column(SmallInteger, default=0)


class Invite(Base):
    """An offer to join a school, for whoever proves they own the phone number."""

    __tablename__ = "invites"
    __table_args__ = (
        CheckConstraint(f"role in {ROLES}", name="role"),
        UniqueConstraint("school_id", "phone"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    phone: Mapped[str] = mapped_column(Text, index=True)
    role: Mapped[str] = mapped_column(Text)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class Section(Timestamps, Base):
    __tablename__ = "sections"
    __table_args__ = (
        CheckConstraint("class_level between 6 and 8", name="class_level"),
        UniqueConstraint("school_id", "class_level", "section", "teacher_id"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    class_level: Mapped[int] = mapped_column(SmallInteger)
    section: Mapped[str] = mapped_column(Text)
    name: Mapped[str] = mapped_column(Text)
    teacher_id: Mapped[str] = mapped_column(ForeignKey("users.id"))


class Student(Timestamps, Base):
    __tablename__ = "students"
    __table_args__ = (UniqueConstraint("section_id", "roll"),)

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    school_id: Mapped[str] = school_fk()
    section_id: Mapped[str] = mapped_column(ForeignKey("sections.id", ondelete="CASCADE"))
    roll: Mapped[int] = mapped_column(SmallInteger)
    name: Mapped[str] = mapped_column(Text)
    name_bn: Mapped[str | None] = mapped_column(Text)
