from fastapi import APIRouter

from app.deps import Db, User
from app.schemas.envelope import Envelope, Ok
from app.schemas.practise import (
    PracticeProgress,
    PracticeSession,
    ReadinessProgress,
    SessionSummary,
    ShareRequest,
    SimScript,
)
from app.services import practise

router = APIRouter(tags=["practise"])


@router.get("/practise/readiness")
async def readiness(db: Db, user: User) -> Envelope[ReadinessProgress]:
    return Envelope(data=await practise.readiness(db, user))


@router.get("/practise/sessions")
async def sessions(db: Db, user: User) -> Envelope[list[SessionSummary]]:
    return Envelope(data=await practise.sessions(db, user))


@router.get("/practise/progress")
async def progress(db: Db, user: User) -> Envelope[PracticeProgress]:
    return Envelope(data=await practise.progress(db, user))


@router.get("/practise/sim-script")
async def sim_script(db: Db, user: User) -> Envelope[SimScript]:
    return Envelope(data=await practise.sim_script(db, user))


@router.get("/practise/sessions/{session_id}")
async def session(session_id: str, db: Db, user: User) -> Envelope[PracticeSession]:
    return Envelope(data=await practise.session(db, user, session_id))


@router.post("/practise/sessions/{session_id}/share")
async def share(
    session_id: str, db: Db, user: User, body: ShareRequest | None = None
) -> Envelope[Ok]:
    await practise.share(db, user, session_id, body.note if body else "")
    return Envelope(data=Ok())
