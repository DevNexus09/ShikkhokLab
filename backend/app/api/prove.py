from fastapi import APIRouter

from app.deps import Db, User
from app.schemas.envelope import Envelope, Ok
from app.schemas.prove import (
    NewReCheck,
    ProveResults,
    ReCheck,
    ReCheckDraft,
    ReCheckRow,
)
from app.services import prove

router = APIRouter(tags=["prove"])


@router.get("/rechecks")
async def rechecks(db: Db, user: User) -> Envelope[list[ReCheckRow]]:
    return Envelope(data=await prove.rechecks(db, user))


@router.post("/rechecks")
async def create_recheck(body: NewReCheck, db: Db, user: User) -> Envelope[ReCheck]:
    return Envelope(data=await prove.create_recheck(db, user, body))


@router.post("/rechecks/{test_id}/printed")
async def mark_printed(test_id: str, db: Db, user: User) -> Envelope[Ok]:
    await prove.mark_printed(db, user, test_id)
    return Envelope(data=Ok())


@router.get("/rechecks/{test_id}")
async def recheck(test_id: str, db: Db, user: User) -> Envelope[ReCheck]:
    return Envelope(data=await prove.recheck(db, user, test_id))


@router.get("/rechecks/{test_id}/draft")
async def recheck_draft(test_id: str, db: Db, user: User) -> Envelope[ReCheckDraft]:
    return Envelope(data=await prove.recheck_draft(db, user, test_id))


@router.get("/prove/{test_id}")
async def prove_results(test_id: str, db: Db, user: User) -> Envelope[ProveResults]:
    return Envelope(data=await prove.prove_results(db, user, test_id))
