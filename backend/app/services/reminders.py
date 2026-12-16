"""What Settings offers: a reminder two weeks after a reteach, and a summary on Sunday morning.

Both run every morning and may run again: each notice has an id of its own and is sent once.
A worker that was down on the day catches up within the week.
"""

from datetime import UTC, date, datetime, timedelta

from sqlalchemy import ColumnElement, exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import TEACHERS
from app.db import models as m
from app.pipeline.process import Deps
from app.repositories.practise import DHAKA
from app.services.notifications import tell

WAIT, WEEK = timedelta(days=14), timedelta(days=7)
SUNDAY = 6


async def send_due(deps: Deps, now: datetime | None = None) -> None:
    now = now or datetime.now(UTC)
    async with deps.database.sessions() as db:
        rechecks = await _rechecks_due(db, now)
        today = now.astimezone(DHAKA).date()
        sunday = today - timedelta(days=(today.weekday() - SUNDAY) % 7)
        weekly = await _weekly(db, sunday)
    for school_id, teacher_id, test_id, title in rechecks:
        await tell(
            deps,
            school_id,
            teacher_id,
            f"Two weeks since you taught it again: time for the re-check of {title}",
            f"/app/prove?test={test_id}",
            only_if="notify_recheck",
            once=f"n-recheck-{test_id}",
        )
    for school_id, teacher_id, title in weekly:
        await tell(
            deps,
            school_id,
            teacher_id,
            title,
            "/app/dashboard",
            only_if="notify_weekly",
            once=f"n-weekly-{teacher_id}-{sunday}",
        )


async def _rechecks_due(db: AsyncSession, now: datetime) -> list[tuple[str, str, str, str]]:
    """Tests whose reteach pack is two to three weeks old, without re-check results."""
    checked = exists().where(m.ReCheck.test_id == m.Diagnostic.id, m.ReCheck.status == "results-in")
    rows = await db.execute(
        select(
            m.Diagnostic.school_id,
            m.Section.teacher_id,
            m.Diagnostic.id,
            m.Diagnostic.title,
            m.Section.class_level,
            m.Section.section,
        )
        .join(m.Section, m.Section.id == m.Diagnostic.section_id)
        .join(m.ReteachPack, m.ReteachPack.test_id == m.Diagnostic.id)
        .join(m.School, m.School.id == m.Diagnostic.school_id)
        .where(
            m.ReteachPack.status == "ready",
            m.ReteachPack.created_at <= now - WAIT,
            m.ReteachPack.created_at > now - WAIT - WEEK,
            ~checked,
            *_real_schools(),
        )
        .order_by(m.Diagnostic.id)
    )
    return [
        (school, teacher, test, f"{title} in {level}{section}")
        for school, teacher, test, title, level, section in rows.all()
    ]


async def _weekly(db: AsyncSession, sunday: date) -> list[tuple[str, str, str]]:
    """What each teacher did in the seven days before `sunday`, in one line."""
    start = datetime.combine(sunday - WEEK, datetime.min.time(), DHAKA)
    end = start + WEEK
    tests = (
        select(func.count())
        .select_from(m.Diagnostic)
        .join(m.Section, m.Section.id == m.Diagnostic.section_id)
        .where(
            m.Section.teacher_id == m.Membership.user_id,
            m.Section.school_id == m.Membership.school_id,
            m.Diagnostic.status == "completed",
            m.Diagnostic.date >= start.date(),
            m.Diagnostic.date < end.date(),
        )
        .scalar_subquery()
    )
    lessons = (
        select(func.count())
        .select_from(m.PracticeSession)
        .where(
            m.PracticeSession.teacher_id == m.Membership.user_id,
            m.PracticeSession.school_id == m.Membership.school_id,
            m.PracticeSession.coach_status == "ready",
            m.PracticeSession.date >= start.date(),
            m.PracticeSession.date < end.date(),
        )
        .scalar_subquery()
    )
    rows = await db.execute(
        select(m.Membership.school_id, m.Membership.user_id, tests, lessons)
        .join(m.School, m.School.id == m.Membership.school_id)
        .where(m.Membership.role.in_(TEACHERS), m.Membership.created_at < end, *_real_schools())
        .order_by(m.Membership.user_id)
    )
    return [
        (school, teacher, f"Your week: {_many(read, 'test')} read, {_many(taught, 'rehearsal')}")
        for school, teacher, read, taught in rows.all()
    ]


def _many(count: int, word: str) -> str:
    return f"{count} {word}" if count == 1 else f"{count} {word}s"


def _real_schools() -> tuple[ColumnElement[bool], ...]:
    return (
        m.School.deleted_at.is_(None),
        func.coalesce(m.School.settings["isDemo"].as_boolean(), False).is_(False),
    )
