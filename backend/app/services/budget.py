"""What AI may cost: each school's month, and each teacher's day.

At 80% of the month's budget the school's admins are told. At 100% nothing new is read or written by
Claude, and lessons go on in text with the scripted class. Marking a lesson that was taught is still
paid for: it costs little, and the daily limits below bound it.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.deps import CurrentUser
from app.errors import AppError
from app.pipeline.process import Deps
from app.repositories.practise import DHAKA
from app.services.notifications import tell

SCHOOL_MONTHLY_USD = 100.0
SETTING = "aiMonthlyBudgetUsd"  # in schools.settings, for a school with another budget
WARN_AT = 0.8
REHEARSAL_SECONDS_PER_DAY = 3 * 3600
LONGEST_LESSON = 45 * 60  # counted for a lesson still being taught; live_room.py ends it then
PHOTOS_PER_TEACHER_PER_DAY = 200

USED_UP = "Your school has used its AI budget for this month."


def month_start() -> datetime:
    return datetime.now(DHAKA).replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def monthly_usd(school: m.School) -> float:
    return float(school.settings.get(SETTING, SCHOOL_MONTHLY_USD))


async def used(db: AsyncSession, school_id: str) -> float:
    """The share of this month's budget that is spent: 1 = all of it."""
    school = await db.get_one(m.School, school_id)
    spent = await db.scalar(
        select(func.sum(m.AiCall.cost_usd)).where(
            m.AiCall.school_id == school_id, m.AiCall.created_at >= month_start()
        )
    )
    budget = monthly_usd(school)
    return (spent or 0) / budget if budget > 0 else 1


async def ensure_left(db: AsyncSession, school_id: str) -> None:
    if await used(db, school_id) >= 1:
        raise AppError(
            429,
            "ai_budget",
            f"{USED_UP} This works again on the 1st. You can still practise lessons in text.",
        )


async def ensure_rehearsal_time(db: AsyncSession, user: CurrentUser) -> None:
    age = func.extract("epoch", func.now() - m.PracticeSession.created_at)
    seconds = case(
        (m.PracticeSession.coach_status == "live", func.least(age, LONGEST_LESSON)),
        else_=m.PracticeSession.duration_sec,
    )
    taught = await db.scalar(
        select(func.sum(seconds)).where(
            m.PracticeSession.teacher_id == user.id,
            m.PracticeSession.date == datetime.now(DHAKA).date(),
        )
    )
    if (taught or 0) >= REHEARSAL_SECONDS_PER_DAY:
        raise AppError(
            429, "daily_limit", "You have practised for 3 hours today. Please go on tomorrow."
        )


async def ensure_photos_left(db: AsyncSession, user: CurrentUser, new: int) -> None:
    recent = await db.scalar(
        select(func.count())
        .select_from(m.AnswerSheet)
        .join(m.Diagnostic, m.Diagnostic.id == m.AnswerSheet.diagnostic_id)
        .join(m.Section, m.Section.id == m.Diagnostic.section_id)
        .where(
            m.Section.teacher_id == user.id,
            m.AnswerSheet.created_at > datetime.now(UTC) - timedelta(days=1),
        )
    )
    if (recent or 0) + new > PHOTOS_PER_TEACHER_PER_DAY:
        raise AppError(
            429,
            "daily_limit",
            f"You can add {PHOTOS_PER_TEACHER_PER_DAY} photos a day. Please add the rest tomorrow.",
        )


async def warn_schools(deps: Deps) -> None:
    """Tells a school's admins once when 80% of the month's budget is spent, and once at 100%."""
    month = month_start()
    async with deps.database.sessions() as db:
        active = select(m.AiCall.school_id).where(m.AiCall.created_at >= month).distinct()
        shares = {s: await used(db, s) for s in list((await db.execute(active)).scalars())}
    for school_id, share in shares.items():
        if share >= WARN_AT:
            await _warn(deps, school_id, month, over=share >= 1)


async def _warn(deps: Deps, school_id: str, month: datetime, *, over: bool) -> None:
    name = f"{month:%B %Y} AI budget"
    title = (
        f"{name} is used up: lessons are in text only, and no new sheets are read until next month"
        if over
        else f"{name}: more than {WARN_AT:.0%} is used"
    )
    async with deps.database.sessions() as db:
        told = select(m.Notification.id).where(
            m.Notification.school_id == school_id, m.Notification.title == title
        )
        if (await db.execute(told.limit(1))).first():
            return
        admins = select(m.Membership.user_id).where(
            m.Membership.school_id == school_id, m.Membership.is_admin
        )
        user_ids = list((await db.execute(admins)).scalars())
    for user_id in user_ids:
        await tell(deps, school_id, user_id, title, "/app/settings")
