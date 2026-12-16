"""Things that break while we work: the database, the worker, the teacher's connection."""

import asyncio
from collections.abc import Sequence
from dataclasses import replace
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import func, select, text, update

from app.ai.fake import FakeSheetReader
from app.ai.sheets import Crop, Reads
from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.jobs.queue import enqueue_scoring
from app.jobs.worker import build_deps, build_worker, restart_stalled
from app.pipeline.process import Deps
from tests.integration.conftest import API
from tests.integration.test_lessons import NEW
from tests.integration.test_reading import data, photo_of, upload

pytestmark = pytest.mark.usefixtures("fresh_db")

JOBS = "procrastinate.procrastinate_jobs"


@pytest.fixture
def deps(api_settings: Settings, seeded_db: Database) -> Deps:
    return build_deps(api_settings, seeded_db)


@pytest.fixture
async def started(api: AsyncClient) -> str:
    """A test whose two photos wait for the worker."""
    made = await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"})
    test_id: str = made["id"]
    await upload(api, test_id, photo_of(test_id, 1), photo_of(test_id, 2))
    await data(api, "POST", f"/tests/{test_id}/process")
    return test_id


async def sql(database: Database, statement: str) -> Any:
    async with database.engine.begin() as conn:
        await conn.execute(text("set local search_path to procrastinate, public"))
        return await conn.execute(text(statement))


async def run_worker(settings: Settings, deps: Deps) -> None:
    worker = build_worker(settings, deps)
    async with worker.open_async():
        await restart_stalled(worker)
        await worker.run_worker_async(wait=False, install_signal_handlers=False)


class DatabaseRestarts(FakeSheetReader):
    """Every connection of the app is cut while the second sheet is being read."""

    def __init__(self, database: Database) -> None:
        super().__init__()
        self._database = database
        self.done = False

    async def read(self, roll: int, crops: Sequence[Crop]) -> tuple[Reads, Reads]:
        if roll == 2 and not self.done:
            self.done = True
            await asyncio.sleep(0.2)  # the first sheet is saved by now
            async with self._database.sessions() as db:
                await db.execute(text("select pg_terminate_backend(pg_backend_pid())"))
        return await super().read(roll, crops)


async def test_a_database_restart_during_a_job_only_delays_it(
    api: AsyncClient, deps: Deps, started: str, seeded_db: Database, api_settings: Settings
) -> None:
    reader = DatabaseRestarts(seeded_db)
    await run_worker(api_settings, replace(deps, reader=lambda _: reader))
    during = await data(api, "GET", f"/tests/{started}")
    await sql(seeded_db, f"update {JOBS} set scheduled_at = now() where status = 'todo'")  # noqa: S608

    await run_worker(api_settings, deps)

    after = await data(api, "GET", f"/tests/{started}")
    assert reader.done
    assert (during["status"], after["status"]) == ("processing", "completed")
    assert after["sheetsUploaded"] == 2


async def test_a_job_whose_worker_died_starts_again(
    api: AsyncClient, deps: Deps, started: str, seeded_db: Database, api_settings: Settings
) -> None:
    await sql(
        seeded_db,
        f"""with dead as (insert into procrastinate.procrastinate_workers (last_heartbeat)
            values (now() - interval '10 minutes') returning id)
            update {JOBS} set status = 'doing', worker_id = (select id from dead)
            where status = 'todo'""",  # noqa: S608
    )

    await run_worker(api_settings, deps)

    assert (await data(api, "GET", f"/tests/{started}"))["status"] == "completed"


async def test_teachers_can_ask_for_work_at_the_same_moment(
    api_app: FastAPI, seeded_db: Database
) -> None:
    await sql(seeded_db, "truncate procrastinate_jobs cascade")

    await asyncio.gather(*(enqueue_scoring(api_app.state.queue, f"s{i}") for i in range(30)))

    assert (await sql(seeded_db, "select count(*) from procrastinate_jobs")).scalar() == 30


# ---------------------------------------------------------------- The same request, sent again


async def lessons(database: Database) -> int:
    async with database.sessions() as db:
        return await db.scalar(select(func.count()).select_from(m.PracticeSession)) or 0


async def test_a_write_sent_again_runs_once_and_gets_the_same_answer(
    api: AsyncClient, seeded_db: Database
) -> None:
    before = await lessons(seeded_db)
    key = {"idempotency-key": "k-1"}

    first = await api.post(API + "/practise/sessions", json=NEW, headers=key)
    again = await api.post(API + "/practise/sessions", json=NEW, headers=key)
    other = await api.post(API + "/practise/sessions", json=NEW, headers={"idempotency-key": "k2"})

    assert first.status_code == again.status_code == 200
    assert first.json() == again.json() != other.json()
    assert await lessons(seeded_db) == before + 2


async def test_a_key_belongs_to_one_signed_in_browser(
    api: AsyncClient, sign_in_as: Any, anonymous: AsyncClient
) -> None:
    key = {"idempotency-key": "k-1"}
    mine = await api.post(API + "/practise/sessions", json=NEW, headers=key)

    colleague = await (await sign_in_as("newTeacher")).post(
        API + "/practise/sessions", json=NEW | {"basedOnTestId": None}, headers=key
    )
    nobody = await anonymous.post(API + "/practise/sessions", json=NEW, headers=key)

    assert colleague.json() != mine.json()
    assert nobody.status_code == 401


async def test_a_failed_write_can_be_tried_again(api: AsyncClient, seeded_db: Database) -> None:
    key = {"idempotency-key": "k-1"}
    refused = await api.post(
        API + "/practise/sessions", json=NEW | {"seats": {"sabbir": "XX-99"}}, headers=key
    )
    async with seeded_db.sessions() as db:
        kept = await db.scalar(select(func.count()).select_from(m.IdempotencyKey))

    fixed = await api.post(API + "/practise/sessions", json=NEW, headers=key)

    assert (refused.status_code, kept, fixed.status_code) == (404, 0, 200)


async def test_the_second_waits_while_the_first_is_running(
    api: AsyncClient, seeded_db: Database, api_app: FastAPI
) -> None:
    key = {"idempotency-key": "k-1"}
    await api.post(API + "/practise/sessions", json=NEW, headers=key)
    async with seeded_db.sessions() as db:
        await db.execute(update(m.IdempotencyKey).values(status=None))
        await db.commit()

    busy = await api.post(API + "/practise/sessions", json=NEW, headers=key)
    await sql(seeded_db, "update idempotency_keys set created_at = now() - interval '5 minutes'")
    later = await api.post(API + "/practise/sessions", json=NEW, headers=key)

    assert (busy.status_code, busy.json()["error"]["code"]) == (409, "in_progress")
    assert later.status_code == 200
