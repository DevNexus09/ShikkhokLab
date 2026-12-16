"""Sign-up, SMS codes, passwords, sessions, CSRF and rate limits."""

import re
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import func, select, update

from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.deps import CSRF_HEADER, SESSION_COOKIE
from app.main import create_app
from app.security import digest
from app.services import auth
from tests.integration.conftest import API, Outbox, SignInAs, keep_csrf

PHONE = "01712-345678"
EMAIL = "Nadia@School.edu.bd"
PASSWORD = "a-long-enough-pass"
SIGNUP = {
    "name": "Nadia Islam",
    "email": EMAIL,
    "phone": PHONE,
    "school": "Shyamoli Model School",
    "role": "teacher",
    "password": PASSWORD,
}

pytestmark = pytest.mark.usefixtures("fresh_db")


def code_in(outbox: Outbox) -> str:
    found = re.search(r"code: (\d{6})", outbox.messages[-1][1])
    assert found
    return found.group(1)


def wrong(code: str) -> str:
    return "000000" if code != "000000" else "111111"


async def post(client: AsyncClient, path: str, body: object = None) -> Response:
    return await client.post(API + path, json=body)


async def sign_up(client: AsyncClient, outbox: Outbox, **changes: str) -> Response:
    started = await post(client, "/auth/signup", {**SIGNUP, **changes})
    assert started.status_code == 200, started.text
    res = await post(
        client,
        "/auth/otp/verify",
        {"challengeId": started.json()["data"]["challengeId"], "code": code_in(outbox)},
    )
    keep_csrf(client)
    return res


async def confirm_email(client: AsyncClient, outbox: Outbox) -> Response:
    token = outbox.messages[-1][1].split("#verify=")[1].split()[0]
    return await post(client, "/auth/email/verify", {"token": token})


async def account_of(client: AsyncClient) -> dict[str, object] | None:
    found: dict[str, object] | None = (await client.get(API + "/auth/session")).json()["data"]
    return found


async def test_sign_up_creates_the_account_once_the_phone_is_proven(
    anonymous: AsyncClient, outbox: Outbox, seeded_db: Database
) -> None:
    res = await sign_up(anonymous, outbox)

    account = res.json()["data"]
    assert outbox.messages[0][0] == account["phone"] == "+8801712345678"
    assert account["email"] == "nadia@school.edu.bd"
    assert (account["role"], account["school"]) == ("teacher", "Shyamoli Model School")
    assert account["onboarded"] is False
    assert await account_of(anonymous) == account
    async with seeded_db.sessions() as db:
        stored = await db.scalar(select(m.User.password_hash).where(m.User.id == account["id"]))
    assert stored and stored.startswith("$argon2id$")


async def test_no_account_exists_before_the_code_is_entered(
    anonymous: AsyncClient, seeded_db: Database
) -> None:
    async with seeded_db.sessions() as db:
        before = await db.scalar(select(func.count()).select_from(m.User))

    await post(anonymous, "/auth/signup", SIGNUP)

    async with seeded_db.sessions() as db:
        assert await db.scalar(select(func.count()).select_from(m.User)) == before


async def test_second_account_with_the_same_phone_is_refused(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    await sign_up(anonymous, outbox)

    res = await sign_up(anonymous, outbox, email="other@school.edu.bd")

    assert res.status_code == 409
    assert res.json()["error"]["code"] == "account_exists"


async def test_wrong_password_and_unknown_email_look_the_same(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    await sign_up(anonymous, outbox)

    bad_password = await post(anonymous, "/auth/login", {"email": EMAIL, "password": "nope"})
    no_account = await post(anonymous, "/auth/login", {"email": "x@y.bd", "password": "nope"})

    assert bad_password.status_code == no_account.status_code == 401
    assert bad_password.json() == no_account.json()


async def test_password_login_works(anonymous: AsyncClient, outbox: Outbox) -> None:
    await sign_up(anonymous, outbox)

    res = await post(anonymous, "/auth/login", {"email": EMAIL, "password": PASSWORD})

    assert res.status_code == 200
    cookies = res.headers.get_list("set-cookie")
    session = next(c for c in cookies if c.startswith(SESSION_COOKIE))
    assert "HttpOnly" in session and "SameSite=lax" in session


async def test_sixth_wrong_code_is_429_and_the_right_one_no_longer_works(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    started = await post(anonymous, "/auth/signup", SIGNUP)
    challenge, code = started.json()["data"]["challengeId"], code_in(outbox)

    statuses = [
        (
            await post(
                anonymous, "/auth/otp/verify", {"challengeId": challenge, "code": wrong(code)}
            )
        ).status_code
        for _ in range(6)
    ]
    late = await post(anonymous, "/auth/otp/verify", {"challengeId": challenge, "code": code})

    assert statuses == [400] * 5 + [429]
    assert late.status_code == 429


async def test_expired_code_is_400(
    anonymous: AsyncClient, outbox: Outbox, seeded_db: Database
) -> None:
    started = await post(anonymous, "/auth/signup", SIGNUP)
    async with seeded_db.sessions() as db:
        await db.execute(update(m.OtpCode).values(expires_at=datetime.now(UTC)))
        await db.commit()

    res = await post(
        anonymous,
        "/auth/otp/verify",
        {"challengeId": started.json()["data"]["challengeId"], "code": code_in(outbox)},
    )

    assert res.status_code == 400


async def test_a_code_works_only_for_the_browser_that_asked(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    """Someone else signing up with my phone must not get an account from the code I type."""
    mine = await post(anonymous, "/auth/signup", SIGNUP)
    await post(anonymous, "/auth/signup", {**SIGNUP, "password": "attackers-password"})

    res = await post(
        anonymous,
        "/auth/otp/verify",
        {"challengeId": mine.json()["data"]["challengeId"], "code": code_in(outbox)},
    )

    assert res.status_code == 400


async def test_code_login_and_single_use(anonymous: AsyncClient, outbox: Outbox) -> None:
    await sign_up(anonymous, outbox)
    started = await post(anonymous, "/auth/otp/request", {"phone": "+880 1712 345678"})
    body = {"challengeId": started.json()["data"]["challengeId"], "code": code_in(outbox)}

    first = await post(anonymous, "/auth/otp/verify", body)
    again = await post(anonymous, "/auth/otp/verify", body)

    assert first.status_code == 200
    assert again.status_code == 400


async def test_unknown_phone_gets_the_same_answer_but_no_sms(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    res = await post(anonymous, "/auth/otp/request", {"phone": "01899999999"})

    assert res.status_code == 200 and res.json()["data"]["challengeId"]
    assert outbox.messages == []


async def test_fourth_code_request_in_ten_minutes_is_429(anonymous: AsyncClient) -> None:
    statuses = [
        (await post(anonymous, "/auth/otp/request", {"phone": PHONE})).status_code for _ in range(4)
    ]

    assert statuses == [200, 200, 200, 429]


async def test_eleventh_login_in_a_minute_is_429(
    anonymous: AsyncClient, seeded_db: Database
) -> None:
    body = {"email": "x@y.bd", "password": "nope"}
    statuses = [(await post(anonymous, "/auth/login", body)).status_code for _ in range(11)]
    async with seeded_db.sessions() as db:  # a minute later
        await db.execute(
            update(m.RateLimit).values(updated_at=datetime.now(UTC) - timedelta(minutes=1))
        )
        await db.commit()

    assert statuses == [401] * 10 + [429]
    assert (await post(anonymous, "/auth/login", body)).status_code == 401


async def test_login_replaces_the_old_session(anonymous: AsyncClient, outbox: Outbox) -> None:
    await sign_up(anonymous, outbox)
    old = anonymous.cookies[SESSION_COOKIE]

    await post(anonymous, "/auth/login", {"email": EMAIL, "password": PASSWORD})

    new = anonymous.cookies[SESSION_COOKIE]
    anonymous.cookies.clear()
    assert new != old
    assert (
        await anonymous.get(API + "/auth/session", headers={"cookie": f"{SESSION_COOKIE}={old}"})
    ).json()["data"] is None


async def test_logout_ends_the_session_on_the_server(api: AsyncClient) -> None:
    token = api.cookies[SESSION_COOKIE]

    res = await post(api, "/auth/logout")

    assert res.status_code == 200
    assert SESSION_COOKIE not in api.cookies
    replay = await api.get(API + "/me", headers={"cookie": f"{SESSION_COOKIE}={token}"})
    assert replay.status_code == 401


@pytest.mark.parametrize("token", ["", "made-up"])
async def test_write_without_the_csrf_token_is_403(api: AsyncClient, token: str) -> None:
    res = await api.patch(API + "/me", json={"name": "Hacked"}, headers={CSRF_HEADER: token})

    assert res.status_code == 403
    assert res.json()["error"]["code"] == "csrf_failed"
    assert (await api.get(API + "/me")).json()["data"]["name"] == "Ashish Roy"


async def test_active_session_is_extended_and_expired_one_refused(
    api: AsyncClient, seeded_db: Database
) -> None:
    session_id = digest(api.cookies[SESSION_COOKIE])

    async def set_expiry(left: timedelta) -> None:
        async with seeded_db.sessions() as db:
            row = await db.get_one(m.AuthSession, session_id)
            row.expires_at = datetime.now(UTC) + left
            await db.commit()

    await set_expiry(timedelta(days=2))
    renewed = await api.get(API + "/me")
    async with seeded_db.sessions() as db:
        left = (await db.get_one(m.AuthSession, session_id)).expires_at - datetime.now(UTC)
    await set_expiry(timedelta(seconds=-1))
    expired = await api.get(API + "/me")

    assert renewed.status_code == 200 and "set-cookie" in renewed.headers
    assert left > timedelta(days=13)
    assert expired.status_code == 401


async def test_password_reset_works_once_and_signs_out_everywhere(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    await sign_up(anonymous, outbox)
    await confirm_email(anonymous, outbox)
    await post(anonymous, "/auth/password/forgot", {"email": EMAIL})
    token = outbox.messages[-1][1].split("#reset=")[1].split()[0]
    body = {"token": token, "password": "another-long-pass"}

    first = await post(anonymous, "/auth/password/reset", body)
    again = await post(anonymous, "/auth/password/reset", body)

    assert (first.status_code, again.status_code) == (200, 400)
    assert await account_of(anonymous) is None
    old = await post(anonymous, "/auth/login", {"email": EMAIL, "password": PASSWORD})
    new = await post(anonymous, "/auth/login", {"email": EMAIL, "password": body["password"]})
    assert (old.status_code, new.status_code) == (401, 200)
    told = [to for to, text in outbox.messages if "password was changed" in text]
    assert told == ["+8801712345678"]


async def test_forgot_password_says_nothing_about_unknown_emails(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    res = await post(anonymous, "/auth/password/forgot", {"email": "nobody@x.bd"})

    assert res.status_code == 200
    assert outbox.messages == []


async def test_validation_errors_never_echo_the_password(anonymous: AsyncClient) -> None:
    res = await post(anonymous, "/auth/signup", {**SIGNUP, "phone": "123", "password": "hunter2"})

    assert res.status_code == 422
    assert "hunter2" not in res.text
    assert "Bangladeshi mobile number" in res.text


@pytest.fixture
def staging() -> Iterator[Settings]:
    yield Settings(
        database_url="postgresql://unused",
        env="staging",
        llm_mode="real",
        anthropic_api_key="test-key",
        session_secret="s" * 32,
        google_application_credentials_json="{}",
        live_url="wss://t",
        sms_gateway_url="https://sms.invalid",
        sms_gateway_key="k",
        email_api_key="k",
        email_from="lab@example.com",
        r2_account_id="a",
        r2_access_key_id="k",
        r2_secret_access_key="s",
        r2_bucket="b",
        sentry_dsn="https://k@sentry.invalid/1",
        otel_exporter_otlp_endpoint="https://otel.invalid",
        allowed_origins=["https://t"],
        _env_file=None,
    )


async def test_staging_has_no_demo_access_and_sets_secure_cookies(
    staging: Settings, seeded_db: Database, outbox: Outbox, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.main.start_telemetry", lambda *_: None)  # it is for the whole process
    app: FastAPI = create_app(staging)
    app.state.db, app.state.notifier = seeded_db, outbox

    async with AsyncClient(transport=ASGITransport(app=app), base_url="https://t") as client:
        demo = await post(client, "/auth/demo", {"role": "teacher"})
        header = await client.get(API + "/tests", headers={"x-demo-user": "tch-ashish"})
        signed_up = await sign_up(client, outbox)

    assert demo.status_code == 404
    assert header.status_code == 401
    assert all("Secure" in c for c in signed_up.headers.get_list("set-cookie"))


async def test_someone_elses_email_gives_no_hold_over_them(
    anonymous: AsyncClient, outbox: Outbox, api: AsyncClient
) -> None:
    """A stranger signs up with Nadia's address and their own phone, before she does."""
    await sign_up(anonymous, outbox, phone="01800000000", password="strangers-password")
    strangers_link = outbox.messages[-1][1].split("#verify=")[1].split()[0]
    await post(anonymous, "/auth/password/forgot", {"email": EMAIL})
    reset_sent = "#reset=" in outbox.messages[-1][1]

    elsewhere = await post(api, "/auth/email/verify", {"token": strangers_link})
    nadia = await sign_up(anonymous, outbox)
    confirmed = await confirm_email(anonymous, outbox)
    later = await sign_up(anonymous, outbox, phone="01900000000")

    assert not reset_sent
    assert elsewhere.status_code == 400
    assert nadia.json()["data"]["email"] == EMAIL.lower()
    assert confirmed.json()["data"]["emailVerified"] is True
    assert later.status_code == 409  # a confirmed email is taken


async def test_guesses_are_limited_per_phone_across_codes(
    anonymous: AsyncClient, outbox: Outbox
) -> None:
    statuses = []
    for _ in range(3):
        started = await post(anonymous, "/auth/signup", SIGNUP)
        challenge, code = started.json()["data"]["challengeId"], code_in(outbox)
        for _ in range(4):
            body = {"challengeId": challenge, "code": wrong(code)}
            statuses.append((await post(anonymous, "/auth/otp/verify", body)).status_code)

    assert statuses == [400] * 10 + [429] * 2


async def test_a_session_ends_after_90_days_however_active(
    api: AsyncClient, seeded_db: Database
) -> None:
    async with seeded_db.sessions() as db:
        await db.execute(
            update(m.AuthSession).values(created_at=datetime.now(UTC) - timedelta(days=90))
        )
        await db.commit()

    assert (await api.get(API + "/me")).status_code == 401


async def test_other_devices_are_signed_out_and_this_one_stays(sign_in_as: SignInAs) -> None:
    here, phone = await sign_in_as("teacher"), await sign_in_as("teacher")
    colleague = await sign_in_as("newTeacher")

    await here.post(API + "/auth/logout/others")

    got = [(await c.get(API + "/me")).status_code for c in (here, phone, colleague)]
    assert got == [200, 401, 200]


async def test_all_text_messages_together_have_a_daily_limit(
    anonymous: AsyncClient, outbox: Outbox, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(auth, "SMS_PER_DAY", 2)

    got = [
        (
            await anonymous.post(API + "/auth/otp/request", json={"phone": f"0171100000{i}"})
        ).status_code
        for i in range(3)
    ]

    assert got == [200, 200, 429]
