"""The second step before the admin console: a code from an authenticator app (RFC 6238).

Each person's secret is worked out from SESSION_SECRET, so the database does not hold it. The
command `python -m app.jobs.schools add-admin` shows it. After SESSION_SECRET changes, run that
again for everyone.
"""

import base64
import hashlib
import hmac
import time
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.config import Settings
from app.db import models as m
from app.deps import SignedIn
from app.errors import AppError
from app.ratelimit import limit
from app.repositories import audit

STEP_SECONDS = 30
OPEN_FOR = timedelta(hours=12)
TRIES, TRIES_SECONDS = 10, 3600


def secret_for(settings: Settings, user_id: str) -> str:
    """What the authenticator app stores, in base32."""
    key = hmac.new(
        settings.session_secret.get_secret_value().encode(), f"staff:{user_id}".encode(), "sha256"
    )
    return base64.b32encode(key.digest()[:20]).decode()


def enrol_address(settings: Settings, user_id: str) -> str:
    name = quote(f"Shikkhok Lab {settings.env}")
    return f"otpauth://totp/{name}?secret={secret_for(settings, user_id)}&issuer={name}"


def code_at(secret: str, step: int) -> str:
    digest = hmac.new(base64.b32decode(secret), step.to_bytes(8), hashlib.sha1).digest()
    start = digest[-1] & 15
    return f"{(int.from_bytes(digest[start : start + 4]) & 0x7FFFFFFF) % 10**6:06d}"


async def unlock(db: AsyncSession, settings: Settings, me: SignedIn, code: str) -> None:
    """Opens the admin console for this browser. A code works once, and up to 30 seconds late."""
    await limit(db, "staff-code", me.user_id, TRIES, TRIES_SECONDS)
    secret, now = secret_for(settings, me.user_id), int(time.time()) // STEP_SECONDS
    step = next((s for s in (now, now - 1) if security.same(code_at(secret, s), code)), 0)
    fresh = await db.execute(  # step 0, a wrong code, is never newer
        update(m.PlatformAdmin)
        .where(m.PlatformAdmin.user_id == me.user_id, m.PlatformAdmin.last_step < step)
        .values(last_step=step)
        .returning(m.PlatformAdmin.user_id)
    )
    if fresh.first() is None:
        raise AppError(400, "invalid_code", "That code is wrong or used. Wait for the next one.")
    await db.execute(
        update(m.AuthSession)
        .where(m.AuthSession.id == me.session_id)
        .values(staff_until=datetime.now(UTC) + OPEN_FOR)
    )
    await audit.record(db, "", me.user_id, me.ip, "platform-unlock", "session", "*")
