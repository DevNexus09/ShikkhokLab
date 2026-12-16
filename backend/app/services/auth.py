"""Sign-up, sign-in and sessions."""

import logging
from datetime import UTC, datetime, timedelta

from fastapi import BackgroundTasks
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.config import Settings
from app.db import models as m
from app.deps import SESSION_LIFE
from app.errors import AppError
from app.ratelimit import limit
from app.repositories import account as repo
from app.schemas.account import SignupRequest
from app.schemas.base import Role
from app.services.notify import Notifier

logger = logging.getLogger(__name__)

OTP_LIFE = timedelta(minutes=5)
OTP_ATTEMPTS = 5
RESET_LIFE = timedelta(hours=1)
MINUTE = 60
TEN_MINUTES = 600
HOUR = 3600
# Teachers in one school often share an internet address, so its limits are wider than a person's.
LOGIN_PER_MINUTE = 10
LOGIN_PER_MINUTE_IP = 50
CODES_PER_TEN_MINUTES = 3
# Over every school and phone, so that nobody can run up our SMS bill from many addresses. Raise it
# before a launch with thousands of sign-ups a day.
SMS_ALL, SMS_PER_DAY, DAY = "sms-all", 2000, 86_400
GUESSES_PER_HOUR = 10  # per phone, across all its codes
RESETS_PER_MINUTE_IP = 20
CODES_PER_TEN_MINUTES_IP = 100  # a whole staff room signing up at a training session


async def start_session(
    db: AsyncSession, user_id: str, ip: str, ua: str, old_token: str | None
) -> str:
    """Always a new token, and the browser's old session ends: a planted cookie gains nothing."""
    if old_token:
        await db.execute(
            delete(m.AuthSession).where(m.AuthSession.id == security.digest(old_token))
        )
    token = security.new_token()
    db.add(
        m.AuthSession(
            id=security.digest(token),
            user_id=user_id,
            expires_at=datetime.now(UTC) + SESSION_LIFE,
            ip=ip,
            ua=ua[:300],
        )
    )
    await db.commit()
    logger.info("signed in user %s", user_id)
    return token


async def end_other_sessions(db: AsyncSession, user_id: str, session_id: str) -> None:
    """For a lost phone, or a shared computer left signed in."""
    await db.execute(
        delete(m.AuthSession).where(
            m.AuthSession.user_id == user_id, m.AuthSession.id != session_id
        )
    )
    await db.commit()


async def end_session(db: AsyncSession, session_id: str) -> None:
    await db.execute(delete(m.AuthSession).where(m.AuthSession.id == session_id))
    await db.commit()


async def check_password(db: AsyncSession, email: str, password: str, ip: str) -> str:
    await limit(db, "login", email, LOGIN_PER_MINUTE, MINUTE)
    await limit(db, "login-ip", ip, LOGIN_PER_MINUTE_IP, MINUTE)
    user = await repo.user_by(db, email=email)
    if not await security.password_matches(user.password_hash if user else None, password):
        logger.warning("failed login from %s", ip)
        raise AppError(401, "invalid_credentials", "That email or password is not right.")
    assert user is not None  # password_matches is False without a stored hash
    return user.id


async def send_code(
    db: AsyncSession,
    settings: Settings,
    notifier: Notifier,
    tasks: BackgroundTasks,
    phone: str,
    ip: str,
    signup: SignupRequest | None = None,
) -> str:
    """Texts a 6-digit code and returns the challenge id that must come back with it.
    The answer is the same for phones without an account; they just get no SMS."""
    await limit(db, "otp", phone, CODES_PER_TEN_MINUTES, TEN_MINUTES)
    await limit(db, "otp-ip", ip, CODES_PER_TEN_MINUTES_IP, TEN_MINUTES)
    await limit(db, SMS_ALL, "", SMS_PER_DAY, DAY)
    challenge, code = security.new_token(), security.new_otp()
    details = None
    if signup:
        details = {
            **signup.model_dump(exclude={"password"}),
            "password_hash": await security.hash_password(signup.password),
        }
    db.add(
        m.OtpCode(
            id=challenge,
            phone=phone,
            code_hash=_code_hash(settings, challenge, code),
            expires_at=datetime.now(UTC) + OTP_LIFE,
            signup=details,
        )
    )
    known = signup is not None or await repo.user_by(db, phone=phone) is not None
    await db.commit()
    if known:
        tasks.add_task(
            notifier.sms, phone, f"Shikkhok Lab code: {code}. It works for 5 minutes. Do not share."
        )
    return challenge


def _code_hash(settings: Settings, challenge: str, code: str) -> str:
    return security.sign(settings.session_secret.get_secret_value(), "otp", f"{challenge}:{code}")


async def check_code(
    db: AsyncSession, settings: Settings, challenge: str, code: str
) -> tuple[str, bool]:
    """The user id, and whether this code finished a sign-up and so created the account."""
    wrong = AppError(400, "invalid_code", "That code is wrong or has expired. Ask for a new one.")
    # Counted before comparing, in one statement, so parallel guesses cannot skip the limit.
    found = (
        await db.execute(
            update(m.OtpCode)
            .where(m.OtpCode.id == challenge)
            .values(attempts=m.OtpCode.attempts + 1)
            .returning(m.OtpCode)
        )
    ).scalar_one_or_none()
    await db.commit()
    if found is None:
        raise wrong
    if found.attempts > OTP_ATTEMPTS:
        raise AppError(429, "too_many_attempts", "Too many wrong codes. Ask for a new one.")
    await limit(db, "otp-guess", found.phone, GUESSES_PER_HOUR, HOUR)
    if found.expires_at <= datetime.now(UTC) or not security.same(
        found.code_hash, _code_hash(settings, challenge, code)
    ):
        raise wrong
    used = await db.execute(
        delete(m.OtpCode).where(m.OtpCode.id == challenge).returning(m.OtpCode.id)
    )
    if used.first() is None:  # the same code was used a moment ago
        raise wrong
    if found.signup:
        return await _create_user(db, found.signup), True
    user = await repo.user_by(db, phone=found.phone)
    await db.commit()
    if user is None:
        raise wrong
    return user.id, False


async def _create_user(db: AsyncSession, signup: dict[str, str]) -> str:
    user = m.User(
        id=security.new_id("u"),
        name=signup["name"],
        name_bn=signup["name"],
        subject="Mathematics",
        years_teaching=0,
        email=signup["email"],
        phone=signup["phone"],
        password_hash=signup["password_hash"],
        signup={"role": signup["role"], "school": signup["school"]},
    )
    # An unconfirmed email does not reserve it: whoever typed it before keeps their phone log-in.
    await db.execute(
        update(m.User)
        .where(m.User.email == user.email, m.User.email_verified.is_(False))
        .values(email=None)
    )
    db.add(user)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        # This does reveal that a confirmed email has an account, at the price of one SMS a try.
        raise AppError(
            409, "account_exists", "This phone or email already has an account. Log in instead."
        ) from exc
    return user.id


def _email_token(settings: Settings, user: m.User) -> str:
    return security.sign(
        settings.session_secret.get_secret_value(), "email", f"{user.id}:{user.email}"
    )


async def send_email_check(
    db: AsyncSession, settings: Settings, notifier: Notifier, tasks: BackgroundTasks, user_id: str
) -> None:
    """Emails a link that proves the address belongs to this signed-in person."""
    user = await db.get_one(m.User, user_id)
    if user.email is None or user.email_verified:
        return
    await limit(db, "email-check", user_id, CODES_PER_TEN_MINUTES, TEN_MINUTES)
    tasks.add_task(
        notifier.email,
        user.email,
        "Confirm your email for Shikkhok Lab",
        "Open this link while you are logged in to confirm your email:\n"
        f"{settings.web_url}/app/settings#verify={_email_token(settings, user)}\n\n"
        "If you did not sign up, ignore this email.",
    )


async def verify_email(db: AsyncSession, settings: Settings, user_id: str, token: str) -> None:
    """The link works only in the account it was sent for, so confirming cannot help a stranger
    who signed up with someone else's address."""
    user = await db.get_one(m.User, user_id)
    if user.email is None or not security.same(token, _email_token(settings, user)):
        raise AppError(400, "invalid_link", "This link is for another account or email.")
    user.email_verified = True
    await db.commit()


async def send_reset_link(
    db: AsyncSession,
    settings: Settings,
    notifier: Notifier,
    tasks: BackgroundTasks,
    email: str,
    ip: str,
) -> None:
    """Says nothing about whether the email has an account."""
    await limit(db, "reset", email, CODES_PER_TEN_MINUTES, TEN_MINUTES)
    await limit(db, "reset-ip", ip, CODES_PER_TEN_MINUTES_IP, TEN_MINUTES)
    user = await repo.user_by(db, email=email)
    if user is None or not user.email_verified:
        return
    token = security.new_token()
    db.add(
        m.PasswordReset(
            id=security.digest(token), user_id=user.id, expires_at=datetime.now(UTC) + RESET_LIFE
        )
    )
    await db.commit()
    # After the #, so the token never reaches a server log or a Referer header.
    link = f"{settings.web_url}/login#reset={token}"
    tasks.add_task(
        notifier.email,
        email,
        "Set a new Shikkhok Lab password",
        f"Open this link within 1 hour to set a new password:\n{link}\n\n"
        "If you did not ask for this, ignore this email.",
    )


async def reset_password(
    db: AsyncSession, notifier: Notifier, tasks: BackgroundTasks, token: str, password: str, ip: str
) -> None:
    """Works once, signs the account out everywhere, and tells the person on their phone: whoever
    did this has their email."""
    await limit(db, "reset-use-ip", ip, RESETS_PER_MINUTE_IP, MINUTE)
    row = (
        await db.execute(
            delete(m.PasswordReset)
            .where(
                m.PasswordReset.id == security.digest(token),
                m.PasswordReset.expires_at > datetime.now(UTC),
            )
            .returning(m.PasswordReset.user_id)
        )
    ).first()
    if row is None:
        raise AppError(400, "invalid_link", "This link has expired or was already used.")
    password_hash = await security.hash_password(password)
    await db.execute(
        update(m.User).where(m.User.id == row.user_id).values(password_hash=password_hash)
    )
    await db.execute(delete(m.PasswordReset).where(m.PasswordReset.user_id == row.user_id))
    await db.execute(delete(m.AuthSession).where(m.AuthSession.user_id == row.user_id))
    phone = await db.scalar(select(m.User.phone).where(m.User.id == row.user_id))
    await db.commit()
    if phone:
        tasks.add_task(
            notifier.sms,
            phone,
            "Your Shikkhok Lab password was changed. Was it not you? Change your email's password, "
            "then log in with your phone number and tell your school admin.",
        )


async def demo_user(db: AsyncSession, settings: Settings, role: Role) -> str:
    """Password-free sign-in to the sample school. Only on a developer's machine and in CI."""
    if settings.is_deployed:
        raise AppError(404, "not_found", "Not found.")
    user_id = await repo.demo_user_id(db, settings.demo_school_id, role)
    if user_id is None:
        raise AppError(503, "not_seeded", "The demo school is not loaded. Run the seed first.")
    return user_id
