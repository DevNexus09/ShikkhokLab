"""Sign-in, consent and audit tables (migration "phase 2 auth")."""

from datetime import datetime
from typing import Any

from sqlalchemy import DDL, DateTime, Float, ForeignKey, Integer, SmallInteger, Text, event, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.types import JSONB


def user_fk() -> Mapped[str]:
    return mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)


def created() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now())


class AuthSession(Base):
    """A signed-in browser. The id is the SHA-256 of the cookie, so a database leak is useless."""

    __tablename__ = "auth_sessions"

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    user_id: Mapped[str] = user_fk()
    created_at: Mapped[datetime] = created()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    # Our own staff typed their authenticator code: the admin console is open until then.
    staff_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ip: Mapped[str] = mapped_column(Text)
    ua: Mapped[str] = mapped_column(Text)


class OtpCode(Base):
    """One SMS code. `signup` holds the new account's details until its phone is proven."""

    __tablename__ = "otp_codes"

    id: Mapped[str] = mapped_column(Text, primary_key=True)  # known only to the browser that asked
    phone: Mapped[str] = mapped_column(Text)
    code_hash: Mapped[str] = mapped_column(Text)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    attempts: Mapped[int] = mapped_column(SmallInteger, default=0)
    signup: Mapped[dict[str, Any] | None] = mapped_column(JSONB)


class PasswordReset(Base):
    __tablename__ = "password_resets"

    id: Mapped[str] = mapped_column(Text, primary_key=True)  # SHA-256 of the emailed token
    user_id: Mapped[str] = user_fk()
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)


class Consent(Base):
    """A school's signed permission to hold student data."""

    __tablename__ = "consents"

    school_id: Mapped[str] = mapped_column(
        ForeignKey("schools.id", ondelete="CASCADE"), primary_key=True
    )
    kind: Mapped[str] = mapped_column(Text, primary_key=True)  # student-data | quality-checks
    signed_by: Mapped[str] = mapped_column(Text)
    signed_at: Mapped[datetime] = created()
    recorded_by: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    document_key: Mapped[str | None] = mapped_column(Text)  # the scanned form, from Phase 3


class AuditLog(Base):
    """Who looked at or changed student-level data. No foreign keys: it outlives what it names."""

    __tablename__ = "audit_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    school_id: Mapped[str] = mapped_column(Text, index=True)
    actor_id: Mapped[str] = mapped_column(Text)
    action: Mapped[str] = mapped_column(Text)
    resource_type: Mapped[str] = mapped_column(Text)
    resource_id: Mapped[str] = mapped_column(Text)
    ip: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = created()


# Nothing in the app, and no mistake in it, can change or delete a line once it is written.
AUDIT_LOG_LOCK = (
    """create or replace function audit_log_is_final() returns trigger language plpgsql as
    $$ begin raise exception 'the audit log cannot be changed'; end $$""",
    """create or replace trigger audit_log_is_final before update or delete on audit_log
    for each statement execute function audit_log_is_final()""",
)
for statement in AUDIT_LOG_LOCK:
    event.listen(AuditLog.__table__, "after_create", DDL(statement))  # type: ignore[no-untyped-call]


class RateLimit(Base):
    """Token buckets, shared by every API machine."""

    __tablename__ = "rate_limits"

    key: Mapped[str] = mapped_column(Text, primary_key=True)
    tokens: Mapped[float] = mapped_column(Float)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
