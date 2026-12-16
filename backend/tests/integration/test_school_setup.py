"""Onboarding, settings, class lists, export, the audit log and closing a school."""

import io
import json
import unicodedata
import zipfile
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select

from app.db import models as m
from app.db.base import Base
from app.db.session import Database
from app.jobs import schools
from app.storage import Storage
from tests.integration.conftest import API, Outbox, SignInAs, ask_sathi
from tests.integration.test_auth import account_of, sign_up

pytestmark = pytest.mark.usefixtures("fresh_db")

DRAFT = {
    "role": "teacher",
    "school": "Shyamoli Model School",
    "years": "3-5",
    "classes": [
        {"classLevel": 7, "section": "A", "students": 3},
        {"classLevel": 8, "section": "B", "students": 2},
    ],
    "topics": ["fractions", "ratio"],
    "consentSignedBy": "Head Teacher",
}


async def data(client: AsyncClient, method: str, path: str, body: object = None) -> Any:
    res = await client.request(method, API + path, json=body)
    assert res.status_code == 200, res.text
    return res.json()["data"]


@pytest.fixture
async def newcomer(anonymous: AsyncClient, outbox: Outbox) -> AsyncClient:
    """Signed up, not yet onboarded."""
    assert (await sign_up(anonymous, outbox)).status_code == 200
    return anonymous


async def count(database: Database, model: type[Base]) -> int:
    async with database.sessions() as db:
        return await db.scalar(select(func.count()).select_from(model)) or 0


async def test_school_data_is_closed_until_onboarding(newcomer: AsyncClient) -> None:
    res = await newcomer.get(API + "/sections")

    assert res.status_code == 403
    assert res.json()["error"]["code"] == "onboarding_required"
    assert len(await data(newcomer, "GET", "/bank")) == 15  # the topics step shows the shared bank


async def test_onboarding_creates_exactly_what_was_chosen(newcomer: AsyncClient) -> None:
    account = await data(newcomer, "POST", "/onboarding", DRAFT)

    sections = await data(newcomer, "GET", "/sections")
    assert account["onboarded"] and account["isAdmin"] and not account["isDemo"]
    assert account["yearsTeaching"] == 3
    assert account["preferences"]["topics"] == ["fractions", "ratio"]
    assert account["consentSignedBy"] == "Head Teacher"
    assert sorted((s["classLevel"], s["section"], len(s["students"])) for s in sections) == [
        (7, "A", 3),
        (8, "B", 2),
    ]
    assert {s["id"] for s in sections} == set(account["sectionIds"])


async def test_onboarding_twice_changes_nothing(newcomer: AsyncClient, seeded_db: Database) -> None:
    first = await data(newcomer, "POST", "/onboarding", DRAFT)
    counts = [await count(seeded_db, t) for t in (m.School, m.Section, m.Student)]

    second = await data(newcomer, "POST", "/onboarding", DRAFT)

    assert second == first
    assert [await count(seeded_db, t) for t in (m.School, m.Section, m.Student)] == counts


async def test_naming_an_existing_school_does_not_join_it(newcomer: AsyncClient) -> None:
    await data(newcomer, "POST", "/onboarding", {**DRAFT, "school": "Green Valley School, Dhaka"})

    assert len(await data(newcomer, "GET", "/sections")) == 2
    assert await data(newcomer, "GET", "/tests") == []


@pytest.mark.parametrize("role", ["teacher", "newTeacher", "mentor", "principal"])
async def test_a_brand_new_school_has_empty_screens_not_errors(
    newcomer: AsyncClient, role: str
) -> None:
    await data(newcomer, "POST", "/onboarding", {**DRAFT, "role": role})
    paths = {
        "teacher": ["/tests", "/rechecks", "/practise/sessions", "/dashboard/teacher"],
        "newTeacher": ["/practise/readiness", "/practise/progress", "/dashboard/teacher"],
        "mentor": ["/mentor/inbox", "/mentor/agreement", "/teachers"],
        "principal": ["/principal/stats", "/principal/summary", "/tests", "/sections"],
    }

    for path in [*paths[role], "/me", "/notifications", "/sathi/suggestions", "/bank"]:
        assert (await newcomer.get(API + path)).status_code == 200, path


async def test_sathi_does_not_describe_sample_students_to_a_real_school(
    newcomer: AsyncClient,
) -> None:
    await data(newcomer, "POST", "/onboarding", DRAFT)

    reply = await ask_sathi(newcomer, "Which students still think 1/3 > 1/2?")

    assert "students" not in reply
    assert reply["text"].endswith("Here is what I looked up: []")  # no tests yet


async def test_settings_are_saved(newcomer: AsyncClient) -> None:
    await data(newcomer, "POST", "/onboarding", DRAFT)
    bangla = "নাদিয়া"  # typed with a decomposed letter

    await data(newcomer, "PATCH", "/me", {"nameBn": unicodedata.normalize("NFD", bangla)})
    await data(newcomer, "PATCH", "/me/preferences", {"rollOnly": True})
    await data(newcomer, "PATCH", "/me/preferences", {"practiceMode": "text"})
    await data(newcomer, "PATCH", "/school/settings", {"deletePhotosAfterDays": 7})

    account = await account_of(newcomer)
    assert account is not None
    assert account["nameBn"] == unicodedata.normalize("NFC", bangla)
    assert account["name"] == "Nadia Islam"
    assert account["deletePhotosAfterDays"] == 7
    preferences: Any = account["preferences"]
    assert (preferences["rollOnly"], preferences["practiceMode"]) == (True, "text")
    assert preferences["topics"] == ["fractions", "ratio"]  # untouched by the patches


async def test_same_class_cannot_be_added_twice(newcomer: AsyncClient) -> None:
    await data(newcomer, "POST", "/onboarding", DRAFT)
    new = {"classLevel": 6, "section": "C", "students": 1}

    first = await newcomer.post(API + "/sections", json=new)
    again = await newcomer.post(API + "/sections", json=new)

    assert (first.status_code, again.status_code) == (200, 409)
    account = await account_of(newcomer)
    assert account is not None and first.json()["data"]["id"] in str(account["sectionIds"])


async def test_student_names_need_consent_first(newcomer: AsyncClient) -> None:
    account = await data(newcomer, "POST", "/onboarding", {**DRAFT, "consentSignedBy": None})
    url = f"/sections/{account['sectionIds'][0]}/students:import"
    body = {"csv": "roll,name\n1,Rina", "commit": True}

    before = await newcomer.post(API + url, json=body)
    await data(newcomer, "POST", "/school/consent", {"signedBy": "Head Teacher"})
    after = await newcomer.post(API + url, json=body)

    assert before.status_code == 409
    assert before.json()["error"]["code"] == "consent_required"
    assert after.json()["data"]["saved"] is True


async def test_import_previews_then_saves_names(newcomer: AsyncClient) -> None:
    await data(newcomer, "POST", "/onboarding", DRAFT)
    section = next(s for s in await data(newcomer, "GET", "/sections") if s["section"] == "A")
    url = f"/sections/{section['id']}/students:import"
    csv = "roll,name,name_bn\n1,Rina Akter,রিনা\n9,Tomal Hossain,\n"

    preview = await data(newcomer, "POST", url, {"csv": csv})
    unchanged = await data(newcomer, "GET", f"/sections/{section['id']}")
    saved = await data(newcomer, "POST", url, {"csv": csv, "commit": True})
    after = await data(newcomer, "GET", f"/sections/{section['id']}")

    assert [r["status"] for r in preview["rows"]] == ["update", "new"]
    assert (preview["saved"], saved["saved"]) == (False, True)
    assert unchanged == section
    assert {s["roll"]: s["name"] for s in after["students"]} == {
        1: "Rina Akter",
        2: "Roll 2",
        3: "Roll 3",
        9: "Tomal Hossain",
    }
    assert after["students"][0]["id"] == section["students"][0]["id"]  # answers stay attached


async def test_one_bad_row_stops_the_whole_import(newcomer: AsyncClient) -> None:
    await data(newcomer, "POST", "/onboarding", DRAFT)
    section = (await data(newcomer, "GET", "/sections"))[0]

    result = await data(
        newcomer,
        "POST",
        f"/sections/{section['id']}/students:import",
        {"csv": "roll,name\n1,Rina\n1,Tomal", "commit": True},
    )

    assert result["saved"] is False
    assert result["rows"][1]["error"] == "Roll 1 appears more than once."
    assert await data(newcomer, "GET", f"/sections/{section['id']}") == section


async def test_export_is_a_zip_of_the_teachers_own_data(api: AsyncClient) -> None:
    res = await api.post(API + "/me/export")

    assert res.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(res.content)) as archive:
        files = {n: json.loads(archive.read(n)) for n in archive.namelist()}
    assert files["account.json"]["name"] == "Ashish Roy"
    assert len(files["tests.json"]) == 3
    assert len(files["classes.json"]) == 2
    assert "passwordHash" not in str(files) and "password_hash" not in str(files)


async def test_student_level_reads_are_audited(
    api: AsyncClient, sign_in_as: SignInAs, seeded_db: Database
) -> None:
    await api.get(API + "/tests/t-7a-fractions/results")
    await api.get(API + "/tests")  # class-level figures only
    await (await sign_in_as("principal")).get(API + "/tests/t-7a-fractions/results")  # refused

    async with seeded_db.sessions() as db:
        rows = (await db.execute(select(m.AuditLog))).scalars().all()
    assert [(r.actor_id, r.action, r.resource_type, r.resource_id) for r in rows] == [
        ("tch-ashish", "read", "test", "t-7a-fractions")
    ]


async def test_closed_school_is_hidden_at_once_and_erased_after_30_days(
    newcomer: AsyncClient, api: AsyncClient, seeded_db: Database, storage: Storage
) -> None:
    await data(newcomer, "POST", "/onboarding", DRAFT)
    await data(api, "GET", "/tests/t-7a-fractions")

    async with seeded_db.sessions() as db:
        await schools.close_school(db, "school-demo")
        await schools.daily(db, storage)
    signed_out = await api.get(API + "/me")
    kept = await count(seeded_db, m.Student)
    async with seeded_db.sessions() as db:
        school = await db.get_one(m.School, "school-demo")
        school.deleted_at = datetime.now(UTC) - timedelta(days=31)
        await db.commit()
        await schools.daily(db, storage)

    assert signed_out.status_code == 401
    assert kept > 80
    assert await count(seeded_db, m.Student) == 5  # the other school's
    assert await count(seeded_db, m.Diagnostic) == 0
    assert await count(seeded_db, m.User) == 1
    assert await count(seeded_db, m.AuditLog) > 0
    assert len(await data(newcomer, "GET", "/sections")) == 2


async def test_closing_can_be_undone(api: AsyncClient, seeded_db: Database) -> None:
    async with seeded_db.sessions() as db:
        await schools.close_school(db, "school-demo")
        await schools.restore_school(db, "school-demo")

    res = await api.post(API + "/auth/demo", json={"role": "teacher"})

    assert res.json()["data"]["onboarded"] is True
