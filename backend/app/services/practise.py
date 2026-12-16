from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import require
from app.db import models as m
from app.deps import CurrentUser, not_found
from app.domain import practise as domain
from app.repositories import content, people
from app.repositories import practise as repo
from app.schemas.practise import (
    PracticeProgress,
    PracticeSession,
    ReadinessProgress,
    SessionSummary,
    SimScript,
)

# What a school sees before it has any practice (the goals are the demo school's).
NO_READINESS = {
    "practiceMinutesThisMonth": 0,
    "practiceMinutesGoal": 180,
    "scores": [],
    "readyAt": 3.5,
}


async def own_sessions(
    db: AsyncSession, user: CurrentUser, session_id: str | None = None
) -> list[PracticeSession]:
    """The caller's own sessions; for a mentor, the ones their own teachers shared."""
    found = await repo.sessions(db, user.school_id, session_id)
    if user.role != "mentor":
        return [s for s in found if s.teacher_id == user.id]
    mentees = {t.id for t in await people.teachers(db, user.school_id) if t.mentor_id == user.id}
    return [s for s in found if s.teacher_id in mentees and s.mentor_status != "not-shared"]


async def session(db: AsyncSession, user: CurrentUser, session_id: str) -> PracticeSession:
    require(user, "session.read")
    found = await own_sessions(db, user, session_id)
    if not found:
        raise not_found("Practice session", session_id)
    return found[0]


async def sessions(db: AsyncSession, user: CurrentUser) -> list[SessionSummary]:
    require(user, "practice.read")
    newest_first = reversed(await own_sessions(db, user))  # also among sessions of one day
    summaries = [domain.summarize_session(s) for s in newest_first]
    return sorted(summaries, key=lambda s: s.date, reverse=True)


async def progress(db: AsyncSession, user: CurrentUser) -> PracticeProgress:
    require(user, "practice.read")
    return domain.practice_progress(await own_sessions(db, user))


async def readiness(db: AsyncSession, user: CurrentUser) -> ReadinessProgress:
    require(user, "readiness.read")
    """The demo school's made-up figures, or none, plus the teacher's own sessions."""
    stored = await stored_readiness(db, user.school_id)
    return domain.readiness(
        stored, await own_sessions(db, user), datetime.now(repo.DHAKA).strftime("%Y-%m")
    )


async def stored_readiness(db: AsyncSession, school_id: str) -> ReadinessProgress:
    data = await content.snapshot(db, school_id, "newTeacherReadiness", NO_READINESS)
    return ReadinessProgress.model_validate(data)


async def sim_script(db: AsyncSession, user: CurrentUser) -> SimScript:
    require(user, "practice.read")
    return SimScript.model_validate(await content.app_content(db, "simScript"))


async def share(db: AsyncSession, user: CurrentUser, session_id: str, note: str) -> None:
    """Asks the mentor to review. Sharing an already shared session changes nothing."""
    require(user, "session.share")
    await session(db, user, session_id)  # 404 unless it is the caller's own
    row = await db.get_one(m.PracticeSession, session_id)
    if row.mentor_status == "not-shared":
        row.mentor_status, row.share_note = "pending", note.strip()
        await db.commit()
