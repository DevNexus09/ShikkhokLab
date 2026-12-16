"""The platform admin console."""

import base64
from datetime import UTC, datetime
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.exc import DBAPIError

from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.jobs.schools import set_admin
from app.jobs.worker import build_deps, build_worker
from app.pipeline.process import mark_failed
from app.services.staff import code_at
from tests.integration.conftest import API, SignInAs, staff_code
from tests.integration.test_authz_matrix import ACCESS
from tests.integration.test_budget import spend
from tests.integration.test_reading import data, photo_of, upload
from tests.integration.test_recovery import JOBS, sql
from tests.seed_data import sections

pytestmark = pytest.mark.usefixtures("fresh_db")

BODY = {"monthBudgetUsd": 250, "code": "000000"}


def url(path: str) -> str:
    return API + path.format(admin_school_id="school-demo", job_id=1, report_id="fb-1")


@pytest.mark.parametrize("route", ACCESS["platform"])
async def test_only_staff_get_in(
    route: str, anonymous: AsyncClient, sign_in_as: SignInAs, seeded_db: Database
) -> None:
    method, path = route.split(" ")
    got = [(await anonymous.request(method, url(path), json=BODY)).status_code]
    for role in ("teacher", "newTeacher", "mentor", "principal"):
        client = await sign_in_as(role)
        got.append((await client.request(method, url(path), json=BODY)).status_code)

    assert got == [401, 403, 403, 403, 403]


async def test_staff_see_schools_and_people_but_no_student(
    staff: AsyncClient, seeded_db: Database
) -> None:
    await spend(seeded_db, 12.5)

    school = (await data(staff, "GET", "/admin/schools"))[0]
    people = await data(staff, "GET", "/admin/schools/school-demo/users")
    changed = await data(staff, "PATCH", "/admin/schools/school-demo", BODY)
    costs = await data(staff, "GET", "/admin/spend")
    missing = await staff.get(API + "/admin/schools/nope/users")

    assert school["consentSignedBy"] and school["students"] > 50
    assert (school["monthSpentUsd"], school["monthBudgetUsd"]) == (12.5, 100)
    assert changed["monthBudgetUsd"] == 250
    assert {p["role"] for p in people} == {"teacher", "newTeacher", "mentor", "principal"}
    assert set(people[0]) == {"id", "name", "role", "isAdmin", "joinedAt"}
    assert [(c["feature"], c["calls"], c["usd"]) for c in costs] == [("read_box.v1", 1, 12.5)]
    assert missing.status_code == 404
    everything = str([school, people, costs])
    assert not [s.name for x in sections().values() for s in x.students if s.name in everything]
    async with seeded_db.sessions() as db:
        log = list((await db.execute(select(m.AuditLog.action))).scalars())
    assert {"platform-read", "platform-update"} <= set(log)


async def test_a_failed_job_can_be_run_again(
    staff: AsyncClient, api: AsyncClient, seeded_db: Database, api_settings: Settings
) -> None:
    await sql(seeded_db, "truncate procrastinate_jobs cascade")
    made = await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"})
    await upload(api, made["id"], photo_of(made["id"], 1))
    await data(api, "POST", f"/tests/{made['id']}/process")
    deps = build_deps(api_settings, seeded_db)
    await mark_failed(deps, made["id"])
    for status in ("doing", "failed"):
        await sql(seeded_db, f"update {JOBS} set status = '{status}'")  # noqa: S608

    overview: Any = await data(staff, "GET", "/admin/jobs")
    job = overview["failed"][0]
    after = await data(staff, "POST", f"/admin/jobs/{job['id']}/retry")
    again = await staff.post(API + f"/admin/jobs/{job['id']}/retry")
    worker = build_worker(api_settings, deps)
    async with worker.open_async():
        await worker.run_worker_async(wait=False, install_signal_handlers=False)

    assert (job["task"], job["about"]) == ("process_sheets", made["id"])
    assert (after["failed"], after["waiting"][0]["waiting"]) == ([], 1)
    assert again.status_code == 404
    assert (await data(api, "GET", f"/tests/{made['id']}"))["status"] == "completed"


async def test_a_failed_job_is_not_run_beside_a_newer_one(
    staff: AsyncClient, api: AsyncClient, seeded_db: Database
) -> None:
    await sql(seeded_db, "truncate procrastinate_jobs cascade")
    made = await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"})
    await upload(api, made["id"], photo_of(made["id"], 1))
    await data(api, "POST", f"/tests/{made['id']}/process")
    for status in ("doing", "failed"):
        await sql(seeded_db, f"update {JOBS} set status = '{status}'")  # noqa: S608
    job = (await data(staff, "GET", "/admin/jobs"))["failed"][0]
    async with seeded_db.sessions() as db:
        await db.execute(update(m.Diagnostic).values(status="failed"))
        await db.commit()
    await data(api, "POST", f"/tests/{made['id']}/process")  # the teacher was faster

    res = await staff.post(API + f"/admin/jobs/{job['id']}/retry")

    assert (res.status_code, res.json()["error"]["code"]) == (409, "already_waiting")


async def test_staff_need_their_authenticator_code(
    sign_in_as: SignInAs, seeded_db: Database, api_settings: Settings
) -> None:
    client = await sign_in_as("mentor")
    user_id = (await data(client, "GET", "/auth/session"))["id"]
    async with seeded_db.sessions() as db:
        await set_admin(db, user_id, allowed=True)

    async def unlock(code: str) -> int:
        return (await client.post(API + "/admin/unlock", json={"code": code})).status_code

    closed = await client.get(API + "/admin/schools")
    old = await unlock(staff_code(api_settings, user_id, ago=5))
    someone_elses = await unlock(staff_code(api_settings, "tch-ashish"))
    code = staff_code(api_settings, user_id)
    right, again = await unlock(code), await unlock(code)
    opened = await client.get(API + "/admin/schools")
    other_browser = await (await sign_in_as("mentor")).get(API + "/admin/schools")
    async with seeded_db.sessions() as db:
        await db.execute(update(m.AuthSession).values(staff_until=datetime.now(UTC)))
        await db.commit()
    later = await client.get(API + "/admin/schools")

    assert closed.json()["error"]["code"] == "staff_code_required"
    assert (old, someone_elses, right, again) == (400, 400, 200, 400)
    assert (opened.status_code, other_browser.status_code, later.status_code) == (200, 403, 403)


async def test_guessing_the_code_stops_after_ten_tries(
    sign_in_as: SignInAs, seeded_db: Database
) -> None:
    client = await sign_in_as("mentor")
    async with seeded_db.sessions() as db:
        await set_admin(db, "tch-shirin", allowed=True)

    got = [
        (await client.post(API + "/admin/unlock", json={"code": "000000"})).status_code
        for _ in range(11)
    ]

    assert got == [400] * 10 + [429]


def test_codes_are_the_ones_authenticator_apps_make() -> None:
    """The test vectors of RFC 6238, cut to six digits."""
    secret = base64.b32encode(b"12345678901234567890").decode()

    assert [code_at(secret, t // 30) for t in (59, 1111111109, 2000000000)] == [
        "287082",
        "081804",
        "279037",
    ]


@pytest.mark.parametrize("change", ["update audit_log set action = 'x'", "delete from audit_log"])
async def test_the_audit_log_cannot_be_changed(
    api: AsyncClient, seeded_db: Database, change: str
) -> None:
    await data(api, "GET", "/tests/t-7a-fractions")

    with pytest.raises(DBAPIError, match="cannot be changed"):
        await sql(seeded_db, change)
