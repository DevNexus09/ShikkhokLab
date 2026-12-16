"""The feedback button, and our staff's list of what came in."""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import update

from app.db import models as m
from app.db.session import Database
from app.jobs.schools import daily
from app.storage import Storage
from tests.integration.conftest import API, SignInAs
from tests.integration.test_reading import data

pytestmark = pytest.mark.usefixtures("fresh_db")

NOTE = {"note": " The camera button does nothing. ", "page": "/app/check/new", "version": "abc"}
PICTURE = b"\xff\xd8\xff a jpeg"


async def test_staff_read_a_report_and_close_it(api: AsyncClient, staff: AsyncClient) -> None:
    sent = await data(api, "POST", "/feedback", NOTE | {"screenshotSize": len(PICTURE)})
    put = await api.put(sent["uploadUrl"], content=PICTURE, headers={"content-type": "image/jpeg"})
    listed = await data(staff, "GET", "/admin/feedback")
    picture = await staff.get(API + f"/admin/feedback/{sent['id']}/screenshot")
    closed = await data(staff, "PATCH", f"/admin/feedback/{sent['id']}", {"status": "done"})

    assert put.status_code == 200
    assert [(r["note"], r["page"], r["role"], r["status"]) for r in listed] == [
        ("The camera button does nothing.", "/app/check/new", "teacher", "new")
    ]
    assert picture.content == PICTURE and "no-store" in picture.headers["cache-control"]
    assert closed["status"] == "done"


async def test_a_picture_that_never_arrived_leaves_the_note(
    api: AsyncClient, staff: AsyncClient
) -> None:
    sent = await data(api, "POST", "/feedback", NOTE | {"screenshotSize": 10})

    assert len(await data(staff, "GET", "/admin/feedback")) == 1
    res = await staff.get(API + f"/admin/feedback/{sent['id']}/screenshot")
    assert res.status_code == 404
    assert (
        await staff.patch(API + "/admin/feedback/no", json={"status": "done"})
    ).status_code == 404


@pytest.mark.parametrize("wrong", [{"note": "  "}, {"note": "x" * 2001}, {"screenshotSize": 9**9}])
async def test_what_cannot_be_sent(api: AsyncClient, wrong: dict[str, object]) -> None:
    assert (await api.post(API + "/feedback", json=NOTE | wrong)).status_code == 422


async def test_twenty_reports_a_day(api: AsyncClient) -> None:
    got = [(await api.post(API + "/feedback", json=NOTE)).status_code for _ in range(21)]

    assert got == [200] * 20 + [429]


async def test_screenshots_go_after_30_days_and_notes_stay(
    api: AsyncClient, staff: AsyncClient, seeded_db: Database, storage: Storage
) -> None:
    sent = await data(api, "POST", "/feedback", NOTE | {"screenshotSize": len(PICTURE)})
    await api.put(sent["uploadUrl"], content=PICTURE, headers={"content-type": "image/jpeg"})
    async with seeded_db.sessions() as db:
        await daily(db, storage)
        assert (await data(staff, "GET", "/admin/feedback"))[0]["hasScreenshot"]
        await db.execute(
            update(m.FeedbackReport).values(created_at=datetime.now(UTC) - timedelta(days=31))
        )
        await db.commit()
        await daily(db, storage)

    report = (await data(staff, "GET", "/admin/feedback"))[0]
    assert (report["hasScreenshot"], report["note"]) == (False, "The camera button does nothing.")


async def test_the_principal_of_a_school_cannot_read_reports(sign_in_as: SignInAs) -> None:
    principal = await sign_in_as("principal")

    assert (await principal.get(API + "/admin/feedback")).status_code == 403
