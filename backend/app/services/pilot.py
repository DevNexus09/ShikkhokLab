"""How the pilot is going, for our own staff: one row per real school, from our own database.
No student and no teacher is named."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import TEACHERS
from app.db import models as m
from app.repositories.practise import DHAKA
from app.schemas.admin import PilotSchool

WEEK, MONTH = timedelta(days=7), timedelta(days=30)


async def schools(db: AsyncSession) -> list[PilotSchool]:
    members = await db.execute(
        select(m.School.id, m.School.name, m.Membership.user_id)
        .join(m.Membership, m.Membership.school_id == m.School.id)
        .where(
            m.Membership.role.in_(TEACHERS),
            m.School.deleted_at.is_(None),
            func.coalesce(m.School.settings["isDemo"].as_boolean(), False).is_(False),
        )
        .order_by(m.School.name, m.School.id)
    )
    teachers: dict[tuple[str, str], set[str]] = {}
    for school_id, name, user_id in members.all():
        teachers.setdefault((school_id, name), set()).add(user_id)

    active, looped = await _active(db), await _looped(db)
    cleared, minutes, spent = await _cleared(db), await _new_minutes(db), await _spent(db)
    return [
        PilotSchool(
            id=school_id,
            name=name,
            teachers=len(theirs),
            active_this_week=len(active & theirs),
            finished_a_loop=len(looped & theirs),
            misconceptions_cleared=cleared.get(school_id, 0),
            new_teacher_minutes=round(minutes.get(school_id, 0) / 60),
            ai_usd_per_teacher=round(spent.get(school_id, 0) / len(theirs), 2),
        )
        for (school_id, name), theirs in teachers.items()
    ]


async def _active(db: AsyncSession) -> set[str]:
    """Who made a test, added photos or taught a practice lesson in the last 7 days."""
    since = datetime.now(UTC) - WEEK
    made = (
        select(m.Section.teacher_id)
        .join(m.Diagnostic, m.Diagnostic.section_id == m.Section.id)
        .where(m.Diagnostic.created_at > since)
    )
    photographed = (
        select(m.Section.teacher_id)
        .join(m.Diagnostic, m.Diagnostic.section_id == m.Section.id)
        .join(m.AnswerSheet, m.AnswerSheet.diagnostic_id == m.Diagnostic.id)
        .where(m.AnswerSheet.created_at > since)
    )
    taught = select(m.PracticeSession.teacher_id).where(m.PracticeSession.created_at > since)
    return set((await db.execute(made.union(photographed, taught))).scalars())


async def _looped(db: AsyncSession) -> set[str]:
    """Who took one test through all four steps, as the teacher home shows them (useLoop.ts)."""
    rehearsed = exists().where(
        m.PracticeSession.teacher_id == m.Section.teacher_id,
        m.PracticeSession.topic == m.Diagnostic.topic,
        m.PracticeSession.date >= m.Diagnostic.date,
        m.PracticeSession.coach_status == "ready",
    )
    query = (
        select(m.Section.teacher_id)
        .join(m.Diagnostic, m.Diagnostic.section_id == m.Section.id)
        .join(m.ReteachPack, m.ReteachPack.test_id == m.Diagnostic.id)
        .join(m.ReCheck, m.ReCheck.test_id == m.Diagnostic.id)
        .where(m.ReteachPack.status == "ready", m.ReCheck.status == "results-in", rehearsed)
    )
    return set((await db.execute(query)).scalars())


async def _cleared(db: AsyncSession) -> dict[str, int]:
    """Before minus after, over every finished re-check."""
    rows = await db.execute(
        select(m.ReCheck.school_id, m.ReCheck.results).where(m.ReCheck.status == "results-in")
    )
    cleared: dict[str, int] = {}
    for school_id, results in rows.all():
        change = sum(r["before"] - r["after"] for r in results)
        cleared[school_id] = cleared.get(school_id, 0) + change
    return cleared


async def _new_minutes(db: AsyncSession) -> dict[str, float]:
    rows = await db.execute(
        select(m.PracticeSession.school_id, func.sum(m.PracticeSession.duration_sec))
        .join(
            m.Membership,
            (m.Membership.user_id == m.PracticeSession.teacher_id)
            & (m.Membership.school_id == m.PracticeSession.school_id),
        )
        .where(
            m.Membership.role == "newTeacher",
            m.PracticeSession.date > (datetime.now(DHAKA) - MONTH).date(),
        )
        .group_by(m.PracticeSession.school_id)
    )
    return {school_id: float(total) for school_id, total in rows.all()}


async def _spent(db: AsyncSession) -> dict[str, float]:
    rows = await db.execute(
        select(m.AiCall.school_id, func.sum(m.AiCall.cost_usd))
        .where(m.AiCall.created_at > datetime.now(UTC) - MONTH)
        .group_by(m.AiCall.school_id)
    )
    return {school_id: float(total) for school_id, total in rows.all()}
