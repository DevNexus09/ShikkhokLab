"""The principal's figures for a real school, against the same numbers counted in Python."""

import csv
import io

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, update

from app.db import models as m
from app.db import views
from app.db.session import Database
from app.domain.numbers import js_round
from tests.integration.conftest import API, SignInAs
from tests.seed_data import rechecks, sections, sessions
from tests.seed_data import tests as diagnostics

pytestmark = pytest.mark.usefixtures("fresh_db")


@pytest.fixture
async def principal(seeded_db: Database, sign_in_as: SignInAs) -> AsyncClient:
    """The demo school as if it were a real one: no stored figures."""
    async with seeded_db.sessions() as db:
        await db.execute(delete(m.SchoolSnapshot))
        await db.execute(update(m.User).where(m.User.id == "tch-ashish").values(name="=1+1"))
        await views.refresh(db)
        await db.commit()
    return await sign_in_as("principal")


def share_holding(only: list[str]) -> float:
    """% of (test, student) pairs with any misconception."""
    sat = {(t.id, a.student_id) for t in diagnostics() if t.id in only for a in t.answers}
    held = {(t.id, x.student_id) for t in diagnostics() if t.id in only for x in t.matches}
    return round(100 * len(held) / len(sat), 1)


async def test_figures_come_from_the_schools_own_work(principal: AsyncClient) -> None:
    stats = (await principal.get(f"{API}/principal/stats")).json()["data"]

    assert {(r["sectionId"], r["topic"]): r["rate"] for r in stats["misconceptionRates"]} == {
        (t.section_id, t.topic): share_holding([t.id]) for t in diagnostics()
    }
    by_month = {r["month"]: r for r in stats["monthlyTrend"]}
    for month in {t.date[:7] for t in diagnostics()}:
        in_month = [t.id for t in diagnostics() if t.date[:7] == month]
        assert by_month[month]["misconceptionRate"] == share_holding(in_month)
    done = [r for r in rechecks() if r.status == "results-in"]
    assert sum(r["rechecksRun"] for r in by_month.values()) == len(done)
    results = [r for rc in done for r in rc.results]
    cleared = sum(len(r.cleared_student_ids) for r in results)
    assert stats["averageClearRate"] == js_round(100 * cleared / sum(r.before for r in results))
    practised = {p["teacherId"]: p["sessions"] for p in stats["practiceHours"]}
    assert practised["tch-ashish"] == len(sessions())
    assert practised["tch-tanzila"] == 0
    assert stats["testsThisTerm"] == len(diagnostics())
    seen = {x["misconceptionId"]: x["sectionsSeen"] for x in stats["topMisconceptions"]}
    assert seen["FR-01"] == 2
    assert (await principal.get(f"{API}/principal/summary")).status_code == 200


async def test_the_report_names_no_student_and_runs_no_formula(principal: AsyncClient) -> None:
    res = await principal.post(f"{API}/principal/reports")

    rows = list(csv.reader(io.StringIO(res.content.decode("utf-8-sig"))))
    cells = [c for row in rows for c in row]
    assert res.headers["content-type"].startswith("text/csv")
    assert ["School", "Green Valley School, Dhaka"] in rows
    assert "'=1+1" in cells and "=1+1" not in cells
    names = {s.name for section in sections().values() for s in section.students}
    assert not names & set(cells)


async def test_a_new_school_gets_zeros(principal: AsyncClient, seeded_db: Database) -> None:
    async with seeded_db.sessions() as db:
        for table in (m.PracticeSession, m.ReCheck, m.ReteachPack, m.Diagnostic):
            await db.execute(delete(table))
        await views.refresh(db)
        await db.commit()

    stats = (await principal.get(f"{API}/principal/stats")).json()["data"]
    summary = await principal.get(f"{API}/principal/summary")

    assert (stats["averageClearRate"], stats["misconceptionRates"]) == (0, [])
    assert summary.status_code == 200
