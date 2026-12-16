import logging
from typing import Annotated

from fastapi import APIRouter, Request
from pydantic import Field

from app.config import Settings
from app.db.session import Database
from app.deps import ClientIp, Db
from app.errors import AppError
from app.ratelimit import limit
from app.schemas.base import Schema
from app.schemas.envelope import Envelope, Ok
from app.services import slo

logger = logging.getLogger(__name__)
REPORTS, PER_SECONDS = 30, 600  # per internet address, which a whole school can share

router = APIRouter(tags=["ops"])


@router.get("/health")
async def health(request: Request) -> dict[str, dict[str, str]]:
    """Liveness: the process is up. Does not touch the database."""
    settings: Settings = request.app.state.settings
    return {"data": {"status": "ok", "version": settings.app_version}}


@router.get("/ready")
async def ready(request: Request) -> dict[str, dict[str, str]]:
    """Readiness: the database answers. Load balancers send traffic only when this is 200."""
    db: Database = request.app.state.db
    if not await db.ping():
        raise AppError(503, "not_ready", "The database is not reachable.")
    return {"data": {"status": "ready"}}


@router.get("/health/jobs")
async def jobs(db: Db) -> dict[str, dict[str, str]]:
    """For the uptime monitor: 503 while background work is slower than promised."""
    if problems := await slo.missed(db):
        raise AppError(503, "slo_missed", "; ".join(problems))
    return {"data": {"status": "ok"}}


class BrowserError(Schema):
    message: Annotated[str, Field(max_length=500)]
    stack: Annotated[str, Field(max_length=4000)] = ""
    path: Annotated[str, Field(max_length=200)] = ""
    version: Annotated[str, Field(max_length=80)] = ""


@router.post("/client-errors")
async def browser_error(body: BrowserError, db: Db, ip: ClientIp) -> Envelope[Ok]:
    """The web app talks to no one but us, so its errors reach Sentry through here."""
    await limit(db, "client-errors", ip, REPORTS, PER_SECONDS)
    logger.error(
        "browser error: %s",
        body.message,
        extra={"page": body.path, "web_version": body.version, "browser_stack": body.stack},
    )
    return Envelope(data=Ok())
