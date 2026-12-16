from fastapi import APIRouter

from app.deps import Db, User
from app.schemas.bank import Persona
from app.schemas.envelope import Envelope, Ok
from app.schemas.school import AppNotification, ClassSection, Teacher
from app.services import people

router = APIRouter(tags=["people"])


@router.get("/me")
async def me(db: Db, user: User) -> Envelope[Teacher]:
    return Envelope(data=await people.me(db, user))


@router.get("/me/mentor")
async def my_mentor(db: Db, user: User) -> Envelope[Teacher]:
    return Envelope(data=await people.my_mentor(db, user))


@router.get("/teachers")
async def teachers(db: Db, user: User) -> Envelope[list[Teacher]]:
    return Envelope(data=await people.teachers(db, user))


@router.get("/sections")
async def sections(db: Db, user: User) -> Envelope[list[ClassSection]]:
    return Envelope(data=await people.sections(db, user))


@router.get("/sections/{section_id}")
async def section(section_id: str, db: Db, user: User) -> Envelope[ClassSection]:
    return Envelope(data=await people.section(db, user, section_id))


@router.get("/notifications")
async def notifications(db: Db, user: User) -> Envelope[list[AppNotification]]:
    return Envelope(data=await people.notifications(db, user))


@router.post("/notifications/{notification_id}/read")
async def read_notification(notification_id: str, db: Db, user: User) -> Envelope[Ok]:
    await people.read_notification(db, user, notification_id)
    return Envelope(data=Ok())


@router.get("/personas")
async def personas(db: Db, user: User) -> Envelope[list[Persona]]:
    return Envelope(data=await people.personas(db, user))
