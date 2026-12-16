from fastapi import APIRouter

from app.api.reading import AppDeps
from app.deps import Db, User
from app.schemas.envelope import Envelope, Ok
from app.schemas.practise import MentorAgreement, MentorInboxItem, MentorReviewRequest
from app.services import mentor

router = APIRouter(tags=["mentor"])


@router.get("/mentor/inbox")
async def inbox(db: Db, user: User) -> Envelope[list[MentorInboxItem]]:
    return Envelope(data=await mentor.inbox(db, user))


@router.get("/mentor/agreement")
async def agreement(db: Db, user: User) -> Envelope[MentorAgreement]:
    return Envelope(data=await mentor.agreement(db, user))


@router.post("/mentor/reviews/{session_id}")
async def submit_review(
    session_id: str, review: MentorReviewRequest, db: Db, user: User, deps: AppDeps
) -> Envelope[Ok]:
    await mentor.submit_review(db, user, deps, session_id, review)
    return Envelope(data=Ok())
