"""The platform admin console: for our own staff, about every school."""

from datetime import date, datetime
from typing import Annotated

from pydantic import Field

from app.schemas.base import Role, Schema


class AdminSchool(Schema):
    id: str
    name: str
    created_at: datetime
    closed_at: datetime | None = None
    users: int
    students: int
    consent_signed_by: str | None = None
    consent_signed_at: datetime | None = None
    month_spent_usd: float
    month_budget_usd: float
    voice_practice: bool  # off: lessons go on in text
    ai_sathi: bool


class AdminUser(Schema):
    """Enough to help someone who calls. No phone, email or student."""

    id: str
    name: str
    role: Role
    is_admin: bool
    joined_at: datetime


class SchoolPatch(Schema):
    month_budget_usd: Annotated[float, Field(ge=0, le=5000)] | None = None
    voice_practice: bool | None = None
    ai_sathi: bool | None = None


class PilotSchool(Schema):
    """The figures the pilot is judged by (docs/pilot/README.md). Names no teacher or student."""

    id: str
    name: str
    teachers: int
    active_this_week: int
    finished_a_loop: int  # teachers who took one test through all four steps
    misconceptions_cleared: int  # before minus after, over every re-check
    new_teacher_minutes: int  # rehearsed in the last 30 days
    ai_usd_per_teacher: float  # in the last 30 days


class WaitingJobs(Schema):
    task: str
    waiting: int
    oldest_seconds: int


class JobTime(Schema):
    task: str
    p95_seconds: int


class FailedJob(Schema):
    id: int
    task: str
    about: str  # the id of the test or lesson
    attempts: int
    failed_at: datetime | None = None


class JobsOverview(Schema):
    missed: list[str]  # promises not kept now (services/slo.py)
    waiting: list[WaitingJobs]
    times: list[JobTime]
    failed: list[FailedJob]


class SpendRow(Schema):
    day: date
    school_id: str
    school: str
    feature: str
    calls: int
    usd: float


class StaffCode(Schema):
    code: Annotated[str, Field(pattern=r"^[0-9]{6}$")]
