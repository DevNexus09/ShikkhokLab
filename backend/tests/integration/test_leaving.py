"""Someone leaves the school: no more access, and their classes go on with a colleague."""

from typing import Any

import pytest
from httpx import AsyncClient

from app.db import models as m
from app.db.session import Database
from app.repositories.account import membership
from tests.integration.conftest import API, SignInAs
from tests.integration.test_reading import data

pytestmark = pytest.mark.usefixtures("fresh_db")

LEAVER = "/school/members/tch-ashish/remove"
HEIR = {"classesTo": "tch-tanzila"}


@pytest.fixture
async def principal(sign_in_as: SignInAs) -> AsyncClient:
    return await sign_in_as("principal")


def error(res: Any) -> tuple[int, str]:
    return res.status_code, res.json()["error"]["code"]


async def test_a_teacher_leaves_and_a_colleague_goes_on(
    api: AsyncClient, principal: AsyncClient, sign_in_as: SignInAs
) -> None:
    before = {t["id"] for t in await data(api, "GET", "/tests")}

    team = await data(principal, "POST", LEAVER, HEIR)

    heir = await sign_in_as("newTeacher")
    assert "tch-ashish" not in [x["id"] for x in team["members"]]
    assert (await api.get(API + "/tests")).status_code == 401  # signed out everywhere
    assert before and before <= {t["id"] for t in await data(heir, "GET", "/tests")}
    results = await data(heir, "GET", "/tests/t-7a-fractions/results")
    assert results["test"]["id"] == "t-7a-fractions"
    for page in ("/principal/summary", "/school/team"):  # the rest of the school still works
        assert (await principal.get(API + page)).status_code == 200


async def test_signing_in_again_leads_to_no_school(
    principal: AsyncClient, seeded_db: Database
) -> None:
    await data(principal, "POST", LEAVER, HEIR)

    async with seeded_db.sessions() as db:
        assert await membership(db, "tch-ashish") is None
        assert await db.get(m.User, "tch-ashish")  # the account is theirs to keep


async def test_a_mentor_who_leaves_is_nobodys_mentor(principal: AsyncClient) -> None:
    team = await data(principal, "POST", "/school/members/tch-shirin/remove", {})

    assert [x for x in team["members"] if x.get("mentorId")] == []


async def test_what_is_refused(principal: AsyncClient, seeded_db: Database) -> None:
    nobody = await principal.post(API + LEAVER, json={})
    to_a_mentor = await principal.post(API + LEAVER, json={"classesTo": "tch-shirin"})
    to_themselves = await principal.post(API + LEAVER, json={"classesTo": "tch-ashish"})
    me = await principal.post(API + "/school/members/tch-kamrul/remove", json={})
    async with seeded_db.sessions() as db:
        db.add(
            m.Section(
                id="same",
                school_id="school-demo",
                class_level=7,
                section="A",
                name="Class 7 A",
                teacher_id="tch-tanzila",
            )
        )
        await db.commit()
    same_class = await principal.post(API + LEAVER, json=HEIR)

    assert error(nobody) == (409, "has_classes")
    assert error(to_a_mentor) == error(to_themselves) == (404, "not_found")
    assert error(me) == (409, "own_account")
    assert error(same_class) == (409, "already_exists")
    assert len((await data(principal, "GET", "/school/team"))["members"]) == 4
