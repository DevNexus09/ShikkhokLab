"""API tests against a real, seeded Postgres. Skipped unless TEST_DATABASE_URL is set."""

import json
import os
import time
from collections.abc import AsyncIterator
from contextlib import AsyncExitStack
from dataclasses import replace
from pathlib import Path
from typing import Any, Protocol

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.config import Settings
from app.db import views
from app.db.base import Base
from app.db.seed import reset, seed
from app.db.session import Database
from app.deps import CSRF_COOKIE, CSRF_HEADER
from app.jobs import queue
from app.jobs.schools import set_admin
from app.jobs.worker import build_deps
from app.main import create_app
from app.services.staff import STEP_SECONDS, code_at, secret_for
from app.storage import Storage, storage_for

DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
API = "/api/v1"


class Outbox:
    """Stands in for SMS and email; tests read the codes and links from it."""

    def __init__(self) -> None:
        self.messages: list[tuple[str, str]] = []

    async def sms(self, phone: str, text: str) -> None:
        self.messages.append((phone, text))

    async def email(self, to: str, subject: str, text: str) -> None:
        self.messages.append((to, text))


class SignInAs(Protocol):
    async def __call__(self, role: str) -> AsyncClient: ...


def pytest_collection_modifyitems(items: list[pytest.Item]) -> None:
    if DATABASE_URL:
        return
    skip = pytest.mark.skip(reason="TEST_DATABASE_URL not set")
    for item in items:
        if "integration" in item.nodeid:
            item.add_marker(skip)


async def reseed(database: Database) -> None:
    async with database.sessions() as db:
        await reset(db)
        await seed(db)
        await db.commit()


async def sathi_events(client: AsyncClient, question: str, **body: object) -> list[Any]:
    res = await client.post(API + "/sathi/messages", json={"question": question, **body})
    assert res.status_code == 200, res.text
    lines = res.text.splitlines()
    return [json.loads(x.removeprefix("data:")) for x in lines if x.startswith("data:")]


async def ask_sathi(client: AsyncClient, question: str) -> Any:
    last = (await sathi_events(client, question))[-1]
    assert last["type"] == "message", last
    return last["message"]


def keep_csrf(client: AsyncClient) -> None:
    """What http.ts does: send the CSRF cookie back as a header."""
    client.headers[CSRF_HEADER] = client.cookies.get(CSRF_COOKIE) or ""


@pytest.fixture(scope="session")
async def seeded_db() -> AsyncIterator[Database]:
    """A fresh schema and the demo school, once per test run."""
    assert DATABASE_URL
    database = Database(DATABASE_URL)
    async with database.engine.begin() as conn:
        for statement in views.DROP:
            await conn.exec_driver_sql(statement)
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
        for statement in views.CREATE:
            await conn.exec_driver_sql(statement)
        await conn.exec_driver_sql("drop schema if exists procrastinate cascade")
        await queue.install(conn)
    await reseed(database)
    yield database
    await database.dispose()


@pytest.fixture
def api_settings(tmp_path: Path) -> Settings:
    assert DATABASE_URL
    return Settings(
        database_url=DATABASE_URL, env="ci", local_files_dir=str(tmp_path), _env_file=None
    )


@pytest.fixture
def storage(api_settings: Settings) -> Storage:
    return storage_for(api_settings)


@pytest.fixture
def outbox() -> Outbox:
    return Outbox()


@pytest.fixture
async def api_app(
    seeded_db: Database, api_settings: Settings, outbox: Outbox
) -> AsyncIterator[FastAPI]:
    app = create_app(api_settings)
    app.state.db = seeded_db  # share one pool across tests
    app.state.notifier = outbox
    app.state.deps = replace(build_deps(api_settings, seeded_db), notifier=outbox)
    async with app.state.queue.open_async():  # these tests do not run the app's own start-up
        yield app


@pytest.fixture
async def anonymous(api_app: FastAPI) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app=api_app), base_url="http://test") as client:
        yield client


@pytest.fixture
async def sign_in_as(api_app: FastAPI) -> AsyncIterator[SignInAs]:
    """A separate browser signed in to the demo school with the given role."""
    async with AsyncExitStack() as stack:

        async def sign_in(role: str) -> AsyncClient:
            client = await stack.enter_async_context(
                AsyncClient(transport=ASGITransport(app=api_app), base_url="http://test")
            )
            res = await client.post(API + "/auth/demo", json={"role": role})
            assert res.status_code == 200, res.text
            keep_csrf(client)
            return client

        yield sign_in


@pytest.fixture
async def api(sign_in_as: SignInAs) -> AsyncClient:
    return await sign_in_as("teacher")


def staff_code(api_settings: Settings, user_id: str, ago: int = 0) -> str:
    return code_at(secret_for(api_settings, user_id), int(time.time()) // STEP_SECONDS - ago)


@pytest.fixture
async def staff(sign_in_as: SignInAs, seeded_db: Database, api_settings: Settings) -> AsyncClient:
    """A mentor who is also one of us, with the admin console open."""
    client = await sign_in_as("mentor")
    user_id = (await client.get(API + "/auth/session")).json()["data"]["id"]
    async with seeded_db.sessions() as db:
        await set_admin(db, user_id, allowed=True)
    code = staff_code(api_settings, user_id)
    res = await client.post(API + "/admin/unlock", json={"code": code})
    assert res.status_code == 200, res.text
    return client


@pytest.fixture
async def fresh_db(seeded_db: Database) -> AsyncIterator[Database]:
    """For tests that change data: the demo school is reloaded afterwards."""
    yield seeded_db
    await reseed(seeded_db)
