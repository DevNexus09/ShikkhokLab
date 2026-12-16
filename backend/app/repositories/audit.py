"""Append-only record of access to student-level data. Nothing in the app updates or deletes it."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m


async def record(
    db: AsyncSession,
    school_id: str,
    actor_id: str,
    ip: str,
    action: str,
    resource_type: str,
    resource_id: str,
) -> None:
    db.add(
        m.AuditLog(
            school_id=school_id,
            actor_id=actor_id,
            ip=ip,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
        )
    )
    await db.commit()
