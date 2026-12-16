from datetime import datetime

from pydantic import TypeAdapter
from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import require
from app.deps import CurrentUser
from app.domain import dashboards as domain
from app.repositories import bank, content, people
from app.repositories import dashboards as repo
from app.repositories.practise import DHAKA
from app.schemas.dashboards import (
    ClassTrendPoint,
    MoveStat,
    PrincipalStats,
    PrincipalSummary,
    TeacherDashboard,
)
from app.services import audit, practise, prove

QUIET_PERSONA = "mitu"  # the simulated student who speaks only when named


async def teacher_dashboard(db: AsyncSession, user: CurrentUser) -> TeacherDashboard:
    require(user, "dashboard.read")
    quiet = next(p for p in await bank.personas(db) if p.id == QUIET_PERSONA)
    trend = TypeAdapter(list[ClassTrendPoint]).validate_python(
        await content.snapshot(db, user.school_id, "classTrend", [])
    )
    moves = TypeAdapter(list[MoveStat]).validate_python(
        await content.snapshot(db, user.school_id, "teachingMoves", [])
    )
    return domain.teacher_dashboard(
        await practise.own_sessions(db, user),
        [row.recheck for row in await prove.rechecks(db, user)],
        trend,
        moves,
        quiet.name.en,
    )


async def principal_stats(db: AsyncSession, user: CurrentUser) -> PrincipalStats:
    """The sample school's stored figures, or a real school's own as of last night. School-level
    numbers only: no student is ever named here."""
    require(user, "principal.read")
    stored = await content.snapshot(db, user.school_id, "principalStats", None)
    if stored is not None:
        return PrincipalStats.model_validate(stored)
    sections = await people.sections(db, user.school_id)
    teachers = [
        t for t in await people.teachers(db, user.school_id) if t.role in ("teacher", "newTeacher")
    ]
    found = await repo.figures(db, user.school_id, datetime.now(DHAKA).date())
    practice = found.pop("practice")
    return PrincipalStats.model_validate(
        {
            **found,
            "school_name": (await people.school(db, user.school_id)).name,
            "teacher_count": len(teachers),
            "section_count": len(sections),
            "student_count": sum(len(s.students) for s in sections.values()),
            "practice_hours": [
                {
                    "hours": 0,
                    "sessions": 0,
                    **practice.get(t.id, {}),
                    "teacher_id": t.id,
                    "teacher_name": t.name,
                    "is_new_teacher": t.role == "newTeacher",
                }
                for t in teachers
            ],
        }
    )


async def principal_summary(db: AsyncSession, user: CurrentUser) -> PrincipalSummary:
    stats = await principal_stats(db, user)
    school = await people.school(db, user.school_id)
    readiness = await practise.stored_readiness(db, user.school_id)
    return domain.principal_summary(
        stats, school.settings["newTeacherTargetSessions"], readiness.practice_minutes_goal
    )


async def principal_report(db: AsyncSession, user: CurrentUser) -> str:
    """The principal's dashboard as a CSV file. shortcut: no PDF; add one when schools ask."""
    stats = await principal_stats(db, user)
    entries = await bank.misconceptions(db, user.school_id)
    await audit.record(db, user, "export", "school-report", user.school_id)
    return domain.report_csv(stats, entries)
