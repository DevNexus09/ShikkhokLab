"""Error reports must not carry what a student or teacher typed."""

import json
from collections.abc import Iterator
from typing import Any

import pytest
import sentry_sdk
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic import BaseModel
from sentry_sdk.envelope import Envelope
from sentry_sdk.transport import Transport
from sqlalchemy.exc import IntegrityError

from app.config import Settings
from app.telemetry import start_sentry
from tests.conftest import UNREACHABLE_DB

SECRET = "Sabbir-Ahmed-7A"


class Captured(Transport):
    sent: list[str] = []  # noqa: RUF012  # the SDK makes the instance itself

    def capture_envelope(self, envelope: Envelope) -> None:
        self.sent.append(
            json.dumps([i.payload.json for i in envelope.items if i.type == "event"], default=str)
        )


@pytest.fixture
def reports() -> Iterator[list[str]]:
    Captured.sent.clear()
    settings = Settings(
        env="local",
        database_url=UNREACHABLE_DB,
        sentry_dsn="https://key@sentry.invalid/1",
        app_version="v9",
        _env_file=None,
    )
    start_sentry(settings, transport=Captured)
    yield Captured.sent
    sentry_sdk.init(dsn=None)


class Marks(BaseModel):
    roll: int


def broken_query(name: str) -> None:
    raise IntegrityError("insert", {"name": name}, Exception(f"Key (name)=({name}) already exists"))


def broken_model(name: str) -> None:
    try:
        Marks.model_validate({"roll": name})
    except ValueError as exc:
        raise RuntimeError("could not read the marks") from exc


@pytest.mark.parametrize("fails", [broken_query, broken_model])
async def test_a_report_says_where_it_broke_but_not_for_whom(
    reports: list[str], fails: Any
) -> None:
    app = FastAPI()

    @app.post("/break")
    async def route(body: dict[str, str]) -> None:
        local = body["name"]
        fails(local)

    async with AsyncClient(
        transport=ASGITransport(app, raise_app_exceptions=False), base_url="http://test"
    ) as client:
        await client.post(f"/break?who={SECRET}", json={"name": SECRET}, headers={"x-who": SECRET})

    sent = "".join(reports)
    assert fails.__name__ in sent and "v9" in sent
    assert SECRET not in sent
