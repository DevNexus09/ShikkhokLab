from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import Scope, require
from app.db import models as m
from app.deps import CurrentUser, not_found
from app.repositories import bank, content, people
from app.schemas.account import Preferences
from app.schemas.bank import Persona
from app.schemas.school import AppNotification, ClassSection, Teacher
from app.services import audit


async def me(db: AsyncSession, user: CurrentUser) -> Teacher:
    require(user, "profile.read")
    return next(t for t in await people.teachers(db, user.school_id) if t.id == user.id)


async def my_mentor(db: AsyncSession, user: CurrentUser) -> Teacher:
    """The caller's mentor, else the school's first mentor (as the mock does)."""
    require(user, "mentor.read")
    teachers = await people.teachers(db, user.school_id)
    mine = next(t for t in teachers if t.id == user.id).mentor_id
    mentor = next((t for t in teachers if t.id == mine), None) or next(
        (t for t in teachers if t.role == "mentor"), None
    )
    if mentor is None:
        raise not_found("Mentor for", user.id)
    return mentor


async def teachers(db: AsyncSession, user: CurrentUser) -> list[Teacher]:
    require(user, "teachers.list")
    return await people.teachers(db, user.school_id)


def _by_roll(section: ClassSection) -> ClassSection:
    return section.model_copy(
        update={
            "students": [
                s.model_copy(update={"name": f"Roll {s.roll}", "name_bn": None})
                for s in section.students
            ]
        }
    )


async def visible_sections(
    db: AsyncSession, user: CurrentUser, scope: Scope, *, real_names: bool = False
) -> dict[str, ClassSection]:
    """The sections in the caller's scope, by id. Principals never get student names, and a teacher
    who asked for roll numbers (to show results in class) gets those, unless `real_names`."""
    found = await people.sections(db, user.school_id)
    if scope == "own":
        own = {key: s for key, s in found.items() if s.teacher_id == user.id}
        person = await db.get_one(m.User, user.id)
        if real_names or not Preferences.model_validate(person.preferences).roll_only:
            return own
        return {key: _by_roll(s) for key, s in own.items()}
    if user.role == "principal":
        return {key: s.model_copy(update={"students": []}) for key, s in found.items()}
    return found


async def sections(db: AsyncSession, user: CurrentUser) -> list[ClassSection]:
    found = await visible_sections(db, user, require(user, "sections.read"))
    await audit.record(db, user, "list", "section")
    return list(found.values())


async def section(db: AsyncSession, user: CurrentUser, section_id: str) -> ClassSection:
    found = (await visible_sections(db, user, require(user, "sections.read"))).get(section_id)
    if found is None:
        raise not_found("Class", section_id)
    await audit.record(db, user, "read", "section", section_id)
    return found


async def notifications(db: AsyncSession, user: CurrentUser) -> list[AppNotification]:
    require(user, "profile.read")
    return await content.notifications(db, user.school_id, user.id)


async def read_notification(db: AsyncSession, user: CurrentUser, notification_id: str) -> None:
    """shortcut: a school-wide notice becomes read for everyone; only the sample school has any.
    Add a table of who read what when schools can send their own."""
    require(user, "profile.read")
    row = await db.get(m.Notification, notification_id)
    if row is None or row.school_id != user.school_id or row.user_id not in (None, user.id):
        raise not_found("Notification", notification_id)
    row.unread = False
    await db.commit()


async def personas(db: AsyncSession, user: CurrentUser) -> list[Persona]:
    require(user, "bank.read")
    return await bank.personas(db)
