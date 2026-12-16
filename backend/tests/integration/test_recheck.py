"""Prove for real: a re-check is printed, photographed and read like a test, then compared."""

import pytest
from httpx import AsyncClient
from sqlalchemy import delete

from app.db import models as m
from app.db.session import Database
from app.pipeline.process import Deps, process_test
from tests.integration.conftest import API
from tests.integration.test_reading import data, photo_of, upload
from tests.integration.test_reading import deps as deps  # the fixture
from tests.seed_data import rechecks

pytestmark = pytest.mark.usefixtures("fresh_db")

TEST = "t-7a-fractions"
DONE = next(r for r in rechecks() if r.results)
ROLLS = (1, 2, 5, 13, 22)


@pytest.fixture
async def sheets_id(api: AsyncClient, seeded_db: Database) -> str:
    async with seeded_db.sessions() as db:
        await db.execute(delete(m.ReCheck).where(m.ReCheck.test_id == TEST))
        await db.commit()
    made = await data(api, "POST", "/rechecks", {"testId": TEST})
    assert (made["status"], len(made["questions"]), made["results"]) == ("not-printed", 5, [])
    sheets: str = made["sheetsId"]
    return sheets


async def run(api: AsyncClient, deps: Deps, sheets_id: str) -> None:
    await upload(api, sheets_id, *(photo_of(sheets_id, roll) for roll in ROLLS))
    await data(api, "POST", f"/tests/{sheets_id}/process")
    await process_test(deps, sheets_id, "tch-ashish")


async def test_the_whole_way_to_before_and_after(
    api: AsyncClient, deps: Deps, sheets_id: str
) -> None:
    await data(api, "POST", f"/rechecks/{TEST}/printed")
    assert (await data(api, "GET", f"/rechecks/{TEST}"))["status"] == "printed"
    assert (await api.get(f"{API}/prove/{TEST}")).status_code == 404

    await run(api, deps, sheets_id)

    prove = await data(api, "GET", f"/prove/{TEST}")
    assert (prove["recheck"]["status"], prove["recheck"]["studentsChecked"]) == ("results-in", 5)
    sat = {f"7A-{roll:02d}" for roll in ROLLS}
    got = {r["misconceptionId"]: r for r in prove["recheck"]["results"]}
    for want in DONE.results:
        mine = got[want.misconception_id]
        assert set(mine["clearedStudentIds"]) == set(want.cleared_student_ids) & sat
        assert set(mine["stillHoldingStudentIds"]) == set(want.still_holding_student_ids) & sat
        assert set(mine["newStudentIds"]) == set(want.new_student_ids) & sat
    assert (await data(api, "GET", "/notifications"))[0]["title"] == (
        "7A Fractions re-check results are in"
    )


async def test_its_sheets_are_not_listed_as_a_test(api: AsyncClient, sheets_id: str) -> None:
    assert sheets_id not in [t["id"] for t in await data(api, "GET", "/tests")]
    assert (await data(api, "GET", f"/tests/{TEST}"))["recheckId"]
    assert (await data(api, "GET", f"/tests/{sheets_id}"))["recheckOf"] == TEST
    again = await api.post(f"{API}/rechecks", json={"testId": sheets_id})
    assert again.status_code == 409
    new = await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"})
    assert new["id"] != sheets_id


async def test_asking_twice_gives_the_same_recheck(api: AsyncClient, sheets_id: str) -> None:
    again = await data(api, "POST", "/rechecks", {"testId": TEST, "misconceptionIds": ["FR-01"]})

    assert (again["sheetsId"], len(again["questions"])) == (sheets_id, 5)


async def test_only_the_chosen_misconceptions_are_asked(api: AsyncClient) -> None:
    """The sample school's older re-checks have no sheets yet: they get them here."""
    body = {"testId": "t-7b-fractions", "misconceptionIds": ["FR-02", "FR-06"]}

    made = await data(api, "POST", "/rechecks", body)

    asked = [(q["number"], q["predicted"][0]["misconceptionId"]) for q in made["questions"]]
    assert asked == [(1, "FR-02"), (2, "FR-06")]
    nothing = await api.post(f"{API}/rechecks", json={**body, "testId": "t-7a-decimals"})
    assert nothing.status_code == 409


async def test_a_corrected_answer_changes_the_comparison(
    api: AsyncClient, deps: Deps, sheets_id: str
) -> None:
    await run(api, deps, sheets_id)

    async def holding() -> int:
        results = (await data(api, "GET", f"/prove/{TEST}"))["recheck"]["results"]
        after: int = next(r["after"] for r in results if r["misconceptionId"] == "FR-01")
        return after

    before = await holding()
    await data(api, "PATCH", f"/tests/{sheets_id}/answers/7A-02/1", {"answer": "1/6"})

    assert (before, await holding()) == (1, 0)
