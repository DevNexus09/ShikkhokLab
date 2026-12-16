"""Inviting colleagues, joining a school, and linking teachers to a mentor."""

from datetime import UTC, datetime
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import update

from app.db import models as m
from app.db.session import Database
from app.jobs import schools
from tests.integration.conftest import API, Outbox, SignInAs
from tests.integration.test_auth import PHONE, sign_up
from tests.integration.test_school_setup import DRAFT, data

pytestmark = pytest.mark.usefixtures("fresh_db")


@pytest.fixture
async def admin(sign_in_as: SignInAs) -> AsyncClient:
    return await sign_in_as("principal")


async def invite(admin: AsyncClient, role: str, phone: str = PHONE) -> Any:
    return await data(admin, "POST", "/school/invites", {"phone": phone, "role": role})


async def test_invited_mentor_joins_and_sees_the_teachers_shared_sessions(
    admin: AsyncClient, anonymous: AsyncClient, outbox: Outbox
) -> None:
    team = await invite(admin, "mentor")
    sms = outbox.messages[-1]
    await sign_up(anonymous, outbox)
    offers = await data(anonymous, "GET", "/invites")

    account = await data(anonymous, "POST", f"/invites/{offers[0]['id']}/accept")
    before = await data(anonymous, "GET", "/mentor/inbox")
    await data(admin, "PATCH", "/school/members/tch-ashish", {"mentorId": account["id"]})
    after = await data(anonymous, "GET", "/mentor/inbox")

    assert [(i["phone"], i["role"]) for i in team["invites"]] == [("+8801712345678", "mentor")]
    assert sms[0] == "+8801712345678" and "/signup" in sms[1]
    assert "Green Valley" not in sms[1]
    assert (offers[0]["school"], offers[0]["role"]) == ("Green Valley School, Dhaka", "mentor")
    assert (account["role"], account["onboarded"], account["isAdmin"]) == ("mentor", True, False)
    assert before == []
    assert len(after) == 3
    assert (await data(admin, "GET", "/school/team"))["invites"] == []


async def test_an_invitation_is_only_for_its_phone(
    admin: AsyncClient, anonymous: AsyncClient, outbox: Outbox
) -> None:
    team = await invite(admin, "teacher", phone="01899999999")
    await sign_up(anonymous, outbox)

    res = await anonymous.post(API + f"/invites/{team['invites'][0]['id']}/accept")

    assert await data(anonymous, "GET", "/invites") == []
    assert res.status_code == 404


@pytest.mark.parametrize("ended", ["cancelled", "expired", "school closed"])
async def test_ended_invitations_cannot_be_used(
    admin: AsyncClient, anonymous: AsyncClient, outbox: Outbox, seeded_db: Database, ended: str
) -> None:
    invite_id = (await invite(admin, "teacher"))["invites"][0]["id"]
    await sign_up(anonymous, outbox)
    if ended == "cancelled":
        await data(admin, "DELETE", f"/school/invites/{invite_id}")
    async with seeded_db.sessions() as db:
        if ended == "expired":
            await db.execute(update(m.Invite).values(expires_at=datetime.now(UTC)))
            await db.commit()
        if ended == "school closed":
            await schools.close_school(db, "school-demo")

    res = await anonymous.post(API + f"/invites/{invite_id}/accept")

    assert res.status_code == 404
    assert await data(anonymous, "GET", "/invites") == []


async def test_inviting_again_replaces_the_role(admin: AsyncClient) -> None:
    await invite(admin, "teacher")

    team = await invite(admin, "mentor", phone="+880 1712 345678")

    assert [i["role"] for i in team["invites"]] == ["mentor"]


async def test_someone_with_a_school_cannot_join_another(
    admin: AsyncClient, anonymous: AsyncClient, outbox: Outbox
) -> None:
    invite_id = (await invite(admin, "teacher"))["invites"][0]["id"]
    await sign_up(anonymous, outbox)
    await data(anonymous, "POST", "/onboarding", DRAFT)

    res = await anonymous.post(API + f"/invites/{invite_id}/accept")

    assert res.status_code == 409
    assert res.json()["error"]["code"] == "already_in_a_school"


async def test_fourth_invitation_to_one_phone_in_a_day_is_429(admin: AsyncClient) -> None:
    body = {"phone": PHONE, "role": "teacher"}

    statuses = [
        (await admin.post(API + "/school/invites", json=body)).status_code for _ in range(4)
    ]

    assert statuses == [200, 200, 200, 429]


@pytest.mark.parametrize(
    ("member", "mentor", "status"),
    [
        ("tch-ashish", "tch-tanzila", 404),  # not a mentor
        ("tch-ashish", "nobody", 404),
        ("tch-shirin", "tch-shirin", 422),  # mentors have no mentor
        ("tch-ashish", "tch-shirin", 200),
    ],
)
async def test_only_teachers_get_a_mentor_and_only_a_mentor_will_do(
    admin: AsyncClient, member: str, mentor: str, status: int
) -> None:
    res = await admin.patch(API + f"/school/members/{member}", json={"mentorId": mentor})

    assert res.status_code == status


async def test_joining_teacher_sees_none_of_a_colleagues_data(
    admin: AsyncClient, anonymous: AsyncClient, outbox: Outbox
) -> None:
    await invite(admin, "teacher")
    await sign_up(anonymous, outbox)
    offer = (await data(anonymous, "GET", "/invites"))[0]
    await data(anonymous, "POST", f"/invites/{offer['id']}/accept")

    assert await data(anonymous, "GET", "/sections") == []
    assert await data(anonymous, "GET", "/tests") == []
    assert (await anonymous.get(API + "/tests/t-7a-fractions")).status_code == 404
    assert (await anonymous.get(API + "/school/team")).status_code == 403
