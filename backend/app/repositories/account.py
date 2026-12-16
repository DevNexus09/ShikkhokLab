"""The signed-in person's own rows. Keyed by user id: these run before the school is known."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m


async def membership(db: AsyncSession, user_id: str) -> m.Membership | None:
    """shortcut: the first school that is not being deleted; add a school switch when someone
    really works in two."""
    query = (
        select(m.Membership)
        .join(m.School, m.School.id == m.Membership.school_id)
        .where(m.Membership.user_id == user_id, m.School.deleted_at.is_(None))
        .order_by(m.Membership.created_at, m.Membership.school_id)
        .limit(1)
    )
    return (await db.execute(query)).scalar_one_or_none()


async def user_by(
    db: AsyncSession, *, email: str | None = None, phone: str | None = None
) -> m.User | None:
    match = m.User.email == email if email is not None else m.User.phone == phone
    return (await db.execute(select(m.User).where(match))).scalar_one_or_none()


async def demo_user_id(db: AsyncSession, school_id: str, role: str) -> str | None:
    query = (
        select(m.Membership.user_id)
        .where(m.Membership.school_id == school_id, m.Membership.role == role)
        .order_by(m.Membership.position)
        .limit(1)
    )
    return (await db.execute(query)).scalar_one_or_none()
