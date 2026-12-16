from fastapi import APIRouter

from app.api.reading import Files
from app.deps import Db, User
from app.schemas.envelope import Envelope
from app.schemas.feedback import FeedbackSent, NewFeedback
from app.services import feedback

router = APIRouter(tags=["feedback"])


@router.post("/feedback")
async def send(body: NewFeedback, db: Db, user: User, storage: Files) -> Envelope[FeedbackSent]:
    return Envelope(data=await feedback.send(db, user, storage, body))
