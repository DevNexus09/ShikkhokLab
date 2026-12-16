import logging

import pytest
from httpx import AsyncClient

from app.db.session import Database
from tests.integration.conftest import API
from tests.integration.test_recovery import JOBS, sql

pytestmark = pytest.mark.usefixtures("fresh_db")


async def clean(database: Database, heartbeat: str) -> None:
    await sql(database, "truncate procrastinate_jobs, procrastinate_workers cascade")
    await sql(
        database,
        "insert into procrastinate_workers (last_heartbeat) "  # noqa: S608
        f"values (now() - interval '{heartbeat}')",
    )


async def test_the_monitor_hears_about_slow_work_and_a_missing_worker(
    anonymous: AsyncClient, seeded_db: Database
) -> None:
    async def asked() -> tuple[int, str]:
        res = await anonymous.get(API + "/health/jobs")
        return res.status_code, res.json().get("error", {}).get("message", "")

    await clean(seeded_db, "5 seconds")
    assert await asked() == (200, "")

    await sql(
        seeded_db,
        f"insert into {JOBS} (queue_name, task_name) values ('default', 'score_session')",  # noqa: S608
    )
    assert (await asked())[0] == 200
    await sql(seeded_db, "update procrastinate_events set at = now() - interval '3 minutes'")
    assert await asked() == (503, "score_session has waited 180 s")

    await sql(seeded_db, f"update {JOBS} set status = 'doing'")  # noqa: S608
    await sql(seeded_db, f"update {JOBS} set status = 'succeeded'")  # noqa: S608
    assert await asked() == (503, "score_session takes 180 s")

    await clean(seeded_db, "10 minutes")
    assert await asked() == (503, "no worker is running")


async def test_a_broken_page_reports_itself(
    anonymous: AsyncClient, caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.ERROR):
        for _ in range(30):
            res = await anonymous.post(
                API + "/client-errors", json={"message": "x is undefined", "path": "/app"}
            )
            assert res.status_code == 200
    flood = await anonymous.post(API + "/client-errors", json={"message": "again"})

    assert "x is undefined" in caplog.text
    assert flood.status_code == 429
