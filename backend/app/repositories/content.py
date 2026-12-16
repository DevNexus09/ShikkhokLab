from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.school import AppNotification


async def snapshot(db: AsyncSession, school_id: str, key: str, empty: Any) -> Any:
    """Stored demo figures, or `empty` for a real school, which has none."""
    row = await db.get(m.SchoolSnapshot, (school_id, key))
    return empty if row is None else row.data


async def app_content(db: AsyncSession, key: str) -> Any:
    row = await db.get(m.AppContent, key)
    if row is None:
        raise LookupError(f"app content '{key}' is missing")
    return row.data


def time_ago(then: datetime, now: datetime) -> str:
    minutes = int((now - then).total_seconds() // 60)
    if minutes < 1:
        return "Just now"
    if minutes < 60:
        return f"{minutes}m ago"
    if minutes < 24 * 60:
        return f"{minutes // 60}h ago"
    days = minutes // (24 * 60)
    return "Yesterday" if days == 1 else f"{days} days ago"


NEWEST = 50


async def notifications(db: AsyncSession, school_id: str, user_id: str) -> list[AppNotification]:
    """School-wide notices plus this user's own, newest first."""
    rows = await db.execute(
        select(m.Notification)
        .where(
            m.Notification.school_id == school_id,
            (m.Notification.user_id.is_(None)) | (m.Notification.user_id == user_id),
        )
        .order_by(m.Notification.created_at.desc(), m.Notification.position)
        .limit(NEWEST)
    )
    now = datetime.now(UTC)
    return [
        AppNotification(
            id=n.id,
            title=n.title,
            time=n.time_label or time_ago(n.created_at, now),
            unread=n.unread,
        )
        for n in rows.scalars()
    ]
