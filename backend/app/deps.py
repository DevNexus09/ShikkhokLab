"""Request dependencies: the database session and who is calling."""

from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.errors import AppError
from app.repositories import account as account_repo
from app.schemas.base import Role

SESSION_COOKIE = "shikkhok_session"
CSRF_COOKIE = "shikkhok_csrf"
CSRF_HEADER = "x-csrf-token"
SAFE_METHODS = ("GET", "HEAD", "OPTIONS")
SESSION_LIFE = timedelta(days=14)
SESSION_MAX_LIFE = timedelta(days=90)  # however active, so a stolen cookie cannot live forever
RENEW_AFTER = timedelta(days=1)  # so an active session is written at most once a day


@dataclass(frozen=True)
class SignedIn:
    """A signed-in person, who may not have joined a school yet."""

    user_id: str
    session_id: str
    ip: str


@dataclass(frozen=True)
class CurrentUser:
    """A signed-in member of a school."""

    id: str
    school_id: str
    role: Role
    is_admin: bool = False
    ip: str = ""


async def get_db(request: Request) -> AsyncIterator[AsyncSession]:
    db: Database = request.app.state.db
    async with db.sessions() as session:
        yield session


Db = Annotated[AsyncSession, Depends(get_db)]


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


AppSettings = Annotated[Settings, Depends(get_app_settings)]


def client_ip(request: Request) -> str:
    """Fly sets Fly-Client-IP itself, so callers cannot fake it. Locally it is ignored."""
    settings: Settings = request.app.state.settings
    if settings.is_deployed and (ip := request.headers.get("fly-client-ip")):
        return ip
    return request.client.host if request.client else "unknown"


ClientIp = Annotated[str, Depends(client_ip)]


def csrf_token(settings: Settings, session_id: str) -> str:
    return security.sign(settings.session_secret.get_secret_value(), "csrf", session_id)


def set_session_cookies(response: Response, settings: Settings, token: str) -> None:
    for name, value, hidden in (
        (SESSION_COOKIE, token, True),
        (CSRF_COOKIE, csrf_token(settings, security.digest(token)), False),
    ):
        response.set_cookie(
            name,
            value,
            max_age=int(SESSION_LIFE.total_seconds()),
            httponly=hidden,
            secure=settings.is_deployed,
            samesite="lax",
        )


def clear_session_cookies(response: Response) -> None:
    for name in (SESSION_COOKIE, CSRF_COOKIE):
        response.delete_cookie(name)


async def maybe_signed_in(
    request: Request, response: Response, db: Db, settings: AppSettings, ip: ClientIp
) -> SignedIn | None:
    """The caller's session, or None. Renews it as it is used; checks CSRF on every write."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        return None
    session_id = security.digest(token)
    found = await db.get(m.AuthSession, session_id)
    now = datetime.now(UTC)
    if found is None or found.expires_at <= now or found.created_at <= now - SESSION_MAX_LIFE:
        return None
    if request.method not in SAFE_METHODS and not security.same(
        request.headers.get(CSRF_HEADER, ""), csrf_token(settings, session_id)
    ):
        raise AppError(403, "csrf_failed", "Please reload the page and try again.")
    if found.expires_at < now + SESSION_LIFE - RENEW_AFTER:
        found.expires_at = now + SESSION_LIFE
        await db.commit()
        set_session_cookies(response, settings, token)
    return SignedIn(user_id=found.user_id, session_id=session_id, ip=ip)


MaybeSignedIn = Annotated[SignedIn | None, Depends(maybe_signed_in)]


async def signed_in(session: MaybeSignedIn) -> SignedIn:
    if session is None:
        raise AppError(401, "unauthenticated", "Please log in.")
    return session


Me = Annotated[SignedIn, Depends(signed_in)]


async def staff(me: Me, db: Db) -> SignedIn:
    if await db.get(m.PlatformAdmin, me.user_id) is None:
        raise AppError(403, "forbidden", "Only Shikkhok Lab staff can open this.")
    return me


# One of our own staff, who has not typed a code yet. Only for the route that takes the code.
Staff = Annotated[SignedIn, Depends(staff)]


async def platform_admin(me: Staff, db: Db) -> SignedIn:
    session = await db.get(m.AuthSession, me.session_id)
    if session is None or session.staff_until is None or session.staff_until <= datetime.now(UTC):
        raise AppError(403, "staff_code_required", "Type the code from your authenticator app.")
    return me


Admin = Annotated[SignedIn, Depends(platform_admin)]


async def current_user(me: Me, db: Db) -> CurrentUser:
    member = await account_repo.membership(db, me.user_id)
    if member is None:
        raise AppError(403, "onboarding_required", "Finish setting up your school first.")
    return CurrentUser(
        id=me.user_id,
        school_id=member.school_id,
        role=member.role,  # type: ignore[arg-type]  # checked by the database
        is_admin=member.is_admin,
        ip=me.ip,
    )


User = Annotated[CurrentUser, Depends(current_user)]


def not_found(what: str, key: str) -> AppError:
    """The same wording as the mock, e.g. 'Test "t-x" was not found.'"""
    return AppError(404, "not_found", f'{what} "{key}" was not found.')
