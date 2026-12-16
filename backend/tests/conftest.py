from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.config import Settings
from app.main import create_app

# Port 1 is never a Postgres server, so readiness checks fail fast in unit tests.
UNREACHABLE_DB = "postgresql://user:pw@127.0.0.1:1/none"


@pytest.fixture
def settings() -> Settings:
    return Settings(env="local", database_url=UNREACHABLE_DB, app_version="test-1", _env_file=None)


@pytest.fixture
def app(settings: Settings) -> FastAPI:
    return create_app(settings)


@pytest.fixture
async def client(app: FastAPI) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c
