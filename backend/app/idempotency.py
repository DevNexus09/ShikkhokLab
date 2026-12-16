"""Runs a write once, however often the browser sends it.

src/services/http.ts gives every POST an Idempotency-Key and sends it again when the connection
drops before an answer. The first answer is kept for a day and given again.
"""

from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from starlette.requests import Request
from starlette.responses import Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.db import models as m
from app.db.session import Database
from app.deps import SESSION_COOKIE
from app.errors import error_response
from app.security import digest

KEEP = timedelta(days=1)
ABANDONED_AFTER = timedelta(minutes=2)  # the machine running the first one died
MAX_BODY = 1_000_000


class _Answer:
    """Passes the answer on and remembers it, if it is one worth giving again."""

    def __init__(self, send: Send) -> None:
        self._send = send
        self.status = 0
        self.body = b""
        self.keep = False

    async def send(self, message: Message) -> None:
        if message["type"] == "http.response.start":
            self.status = message["status"]
            headers = dict(message.get("headers", []))
            self.keep = (
                200 <= self.status < 300
                and headers.get(b"content-type", b"").startswith(b"application/json")
                and b"set-cookie" not in headers
            )
        elif self.keep:
            self.body += message.get("body", b"")
            self.keep = len(self.body) <= MAX_BODY
        await self._send(message)


class IdempotencyMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return
        request = Request(scope)
        sent, session = request.headers.get("idempotency-key"), request.cookies.get(SESSION_COOKIE)
        if not sent or not session:
            await self.app(scope, receive, send)
            return
        db: Database = scope["app"].state.db
        key = digest(f"{session}|{scope['path']}|{sent}")
        if earlier := await _begin(db, key):
            await earlier(scope, receive, send)
            return
        answer = _Answer(send)
        done = False
        try:
            await self.app(scope, receive, answer.send)
            done = answer.keep
        finally:
            await _finish(db, key, answer if done else None)


async def _begin(database: Database, key: str) -> Response | None:
    """None when this request is the first. Otherwise the answer to give instead of running it."""
    now = datetime.now(UTC)
    async with database.sessions() as db:
        await db.execute(
            delete(m.IdempotencyKey).where(
                m.IdempotencyKey.key == key,
                m.IdempotencyKey.status.is_(None),
                m.IdempotencyKey.created_at < now - ABANDONED_AFTER,
            )
        )
        first = await db.execute(
            insert(m.IdempotencyKey)
            .values(key=key)
            .on_conflict_do_nothing()
            .returning(m.IdempotencyKey.key)
        )
        if first.first():
            await db.commit()
            return None
        row = (
            await db.execute(select(m.IdempotencyKey).where(m.IdempotencyKey.key == key))
        ).scalar_one_or_none()
    if row is None or row.status is None:
        return error_response(409, "in_progress", "This is still being done. Please wait a moment.")
    return Response(row.body, row.status, media_type="application/json")


async def _finish(database: Database, key: str, answer: _Answer | None) -> None:
    mine = m.IdempotencyKey.key == key
    async with database.sessions() as db:
        if answer:
            values = {"status": answer.status, "body": answer.body}
            await db.execute(update(m.IdempotencyKey).where(mine).values(**values))
        else:  # it failed, or cannot be given again: the next try runs
            await db.execute(delete(m.IdempotencyKey).where(mine))
        await db.commit()
