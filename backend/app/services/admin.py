"""What our own staff can see and do. Every function is behind deps.Admin, not authz.py: that table
is about members of one school."""

from collections.abc import Callable, Coroutine
from datetime import UTC, datetime, timedelta
from typing import Any

from procrastinate import App
from sqlalchemy import Date, cast, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.deps import SignedIn, not_found
from app.errors import AppError
from app.jobs.queue import GENERATE_RETEACH, PROCESS_SHEETS, SCORE_SESSION
from app.repositories import audit, jobs
from app.schemas.admin import (
    AdminSchool,
    AdminUser,
    FailedJob,
    JobsOverview,
    JobTime,
    SchoolPatch,
    SpendRow,
    WaitingJobs,
)
from app.services import budget, slo, switches
from app.services.account import STUDENT_DATA

SPEND_DAYS = 30


async def schools(db: AsyncSession, only: str | None = None) -> list[AdminSchool]:
    def counted(table: type[m.Membership] | type[m.Student]) -> Any:
        return (
            select(func.count())
            .select_from(table)
            .where(table.school_id == m.School.id)
            .scalar_subquery()
        )

    spent = (
        select(func.coalesce(func.sum(m.AiCall.cost_usd), 0))
        .where(m.AiCall.school_id == m.School.id, m.AiCall.created_at >= budget.month_start())
        .scalar_subquery()
    )
    query = (
        select(m.School, m.Consent, counted(m.Membership), counted(m.Student), spent)
        .outerjoin(
            m.Consent, (m.Consent.school_id == m.School.id) & (m.Consent.kind == STUDENT_DATA)
        )
        .order_by(m.School.created_at.desc(), m.School.id)
    )
    if only:
        query = query.where(m.School.id == only)
    return [
        AdminSchool(
            id=school.id,
            name=school.name,
            created_at=school.created_at,
            closed_at=school.deleted_at,
            users=users,
            students=students,
            consent_signed_by=consent.signed_by if consent else None,
            consent_signed_at=consent.signed_at if consent else None,
            month_spent_usd=round(usd, 4),
            month_budget_usd=budget.monthly_usd(school),
            voice_practice=switches.on(school, "voicePractice"),
            ai_sathi=switches.on(school, "aiSathi"),
        )
        for school, consent, users, students, usd in (await db.execute(query)).all()
    ]


async def users(db: AsyncSession, me: SignedIn, school_id: str) -> list[AdminUser]:
    if await db.get(m.School, school_id) is None:
        raise not_found("School", school_id)
    rows = await db.execute(
        select(m.User, m.Membership)
        .join(m.Membership, m.Membership.user_id == m.User.id)
        .where(m.Membership.school_id == school_id)
        .order_by(m.Membership.position, m.User.name)
    )
    found = [
        AdminUser.model_validate(
            {
                "id": user.id,
                "name": user.name,
                "role": member.role,
                "is_admin": member.is_admin,
                "joined_at": member.created_at,
            }
        )
        for user, member in rows.all()
    ]
    await audit.record(db, school_id, me.user_id, me.ip, "platform-read", "users", school_id)
    return found


async def update_school(
    db: AsyncSession, me: SignedIn, school_id: str, patch: SchoolPatch
) -> AdminSchool:
    school = await db.get(m.School, school_id, with_for_update=True)
    if school is None:
        raise not_found("School", school_id)
    changes = {
        budget.SETTING: patch.month_budget_usd,
        "voicePractice": patch.voice_practice,
        "aiSathi": patch.ai_sathi,
    }
    school.settings = {
        **school.settings,
        **{name: value for name, value in changes.items() if value is not None},
    }
    await audit.record(db, school_id, me.user_id, me.ip, "platform-update", "school", school_id)
    return (await schools(db, school_id))[0]


async def jobs_overview(db: AsyncSession) -> JobsOverview:
    now = await jobs.health(db)
    return JobsOverview(
        missed=await slo.missed(db),
        waiting=[
            WaitingJobs(
                task=w["task"], waiting=w["waiting"], oldest_seconds=round(w["oldest_seconds"])
            )
            for w in now.waiting
        ],
        times=[JobTime(task=t["task"], p95_seconds=round(t["p95_seconds"])) for t in now.taken],
        failed=[
            FailedJob(
                id=f["id"],
                task=f["task"],
                about=f["args"].get("test_id") or f["args"].get("session_id") or "",
                attempts=f["attempts"],
                failed_at=f["failed_at"],
            )
            for f in await jobs.failed(db)
        ],
    )


async def _reading_again(db: AsyncSession, args: dict[str, Any]) -> None:
    await db.execute(
        update(m.Diagnostic)
        .where(m.Diagnostic.id == args["test_id"], m.Diagnostic.status == "failed")
        .values(status="processing")
    )


async def _marking_again(db: AsyncSession, args: dict[str, Any]) -> None:
    await db.execute(
        update(m.PracticeSession)
        .where(
            m.PracticeSession.id == args["session_id"], m.PracticeSession.coach_status == "failed"
        )
        .values(coach_status="pending")
    )


async def _writing_again(db: AsyncSession, args: dict[str, Any]) -> None:
    await db.execute(
        update(m.ReteachPack)
        .where(m.ReteachPack.test_id == args["test_id"], m.ReteachPack.status == "failed")
        .values(status="generating")
    )


# A job that gave up marked its test or lesson as failed, and skips failed ones.
_AGAIN: dict[str, Callable[[AsyncSession, dict[str, Any]], Coroutine[Any, Any, None]]] = {
    PROCESS_SHEETS: _reading_again,
    SCORE_SESSION: _marking_again,
    GENERATE_RETEACH: _writing_again,
}


async def retry(db: AsyncSession, me: SignedIn, queue: App, job_id: int) -> JobsOverview:
    found = await jobs.failed_job(db, job_id)
    if found is None:
        raise not_found("Failed job", str(job_id))
    task, args = found
    if await jobs.is_waiting(db, job_id):
        raise AppError(409, "already_waiting", "The same work was asked for again already.")
    if task in _AGAIN:
        await _AGAIN[task](db, args)
    await audit.record(db, "", me.user_id, me.ip, "platform-retry", "job", str(job_id))
    await queue.job_manager.retry_job_by_id_async(job_id, retry_at=datetime.now(UTC))
    return await jobs_overview(db)


async def spend(db: AsyncSession) -> list[SpendRow]:
    day = cast(func.timezone("Asia/Dhaka", m.AiCall.created_at), Date)
    rows = await db.execute(
        select(
            day,
            m.School.id,
            m.School.name,
            m.AiCall.feature,
            func.count(),
            func.sum(m.AiCall.cost_usd),
        )
        .join(m.School, m.School.id == m.AiCall.school_id)
        .where(m.AiCall.created_at > datetime.now(UTC) - timedelta(days=SPEND_DAYS))
        .group_by(day, m.School.id, m.School.name, m.AiCall.feature)
        .order_by(day.desc(), func.sum(m.AiCall.cost_usd).desc())
    )
    return [
        SpendRow(day=d, school_id=i, school=name, feature=feature, calls=calls, usd=round(usd, 4))
        for d, i, name, feature, calls, usd in rows.all()
    ]
