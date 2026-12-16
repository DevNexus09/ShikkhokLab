"""Token buckets in Postgres, so the limit holds across every API machine."""

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.errors import AppError
from app.security import digest

# One statement, so two requests at once cannot both take the last token.
_TAKE = text("""
    insert into rate_limits as r (key, tokens, updated_at) values (:key, :burst - 1, now())
    on conflict (key) do update set
        tokens = least(:burst, r.tokens + extract(epoch from now() - r.updated_at) * :rate) - 1,
        updated_at = now()
    where least(:burst, r.tokens + extract(epoch from now() - r.updated_at) * :rate) >= 1
    returning key
""")


async def limit(db: AsyncSession, action: str, who: str, burst: int, seconds: int) -> None:
    """Allows `burst` calls per `seconds`. Commits at once, so a failed request still counts."""
    key = f"{action}:{digest(who)}"  # hashed: phone numbers and emails are not kept here
    params = {"key": key, "burst": float(burst), "rate": burst / seconds}
    taken = (await db.execute(_TAKE, params)).first()
    await db.commit()
    if taken is None:
        raise AppError(429, "rate_limited", "Too many tries. Please wait a few minutes.")
