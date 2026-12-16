import asyncio
import logging

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker, create_async_engine

logger = logging.getLogger(__name__)

PING_TIMEOUT_SECONDS = 2


def async_url(url: str) -> str:
    """Turns the URL forms Neon and Fly give (postgres://, ?sslmode=) into an asyncpg URL."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+asyncpg://" + url.removeprefix(prefix)
    return url.replace("sslmode=", "ssl=")  # asyncpg names this parameter ssl


class Database:
    def __init__(self, url: str) -> None:
        self.engine: AsyncEngine = create_async_engine(
            async_url(url),
            pool_pre_ping=True,
            hide_parameters=True,  # errors go to the logs, and values can be student names
        )
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)

    async def ping(self) -> bool:
        try:
            async with asyncio.timeout(PING_TIMEOUT_SECONDS), self.engine.connect() as conn:
                await conn.execute(text("select 1"))
        except Exception as exc:  # any failure means "not ready"; the reason is logged
            logger.warning("database ping failed: %r", exc)
            return False
        return True

    async def dispose(self) -> None:
        await self.engine.dispose()
