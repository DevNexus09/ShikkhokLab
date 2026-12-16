from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import CurrentUser
from app.repositories import audit


async def record(
    db: AsyncSession, user: CurrentUser, action: str, resource_type: str, resource_id: str = "*"
) -> None:
    """Call after the access is allowed, before student data leaves the service."""
    await audit.record(db, user.school_id, user.id, user.ip, action, resource_type, resource_id)
