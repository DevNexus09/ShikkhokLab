"""Load test: five times the pilot (50 teachers, 2,000 students) for a few minutes.

At the same time: 60 reads a second, 10 classes of 40 photos, and 30 rehearsals. Uses a server of
its own, with made-up AI answers, so it measures us and not Claude or Google.

    createdb shikkhok_load
    export ENV=ci LLM_MODE=fake DATABASE_URL=postgresql://localhost/shikkhok_load
    uv run alembic upgrade head && uv run python -m app.db.seed
    uv run uvicorn --factory tests.load:api --port 8010 --log-level warning   # in one terminal
    uv run python -m app.jobs.worker                                          # in another
    uv run python -m tests.load http://127.0.0.1:8010 --seconds 180
"""

import argparse
import asyncio
import json
import random
import statistics
import time
from collections import Counter
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any

import httpx
from fastapi import FastAPI
from websockets.asyncio.client import connect

from app import security
from app.config import Settings, get_settings
from app.db import models as m
from app.db.session import Database
from app.deps import CSRF_COOKIE, SESSION_COOKIE, SESSION_LIFE, SignedIn, csrf_token
from app.schemas.account import NewSection, OnboardingRequest
from app.services.school import onboard
from tests.sheet_images import draw_sheet, photograph

TEACHERS, CLASSES, LESSONS, READS_PER_SECOND, STUDENTS = 50, 10, 30, 60, 40
READS = ("/me", "/sections", "/tests", "/bank", "/practise/sessions", "/notifications")
READ_P95_SECONDS, MAX_ERRORS, CLASS_SECONDS = 0.4, 0.01, 180  # docs/RUNBOOK.md


def api() -> FastAPI:
    """The API without the worker inside it: that runs beside it, as when deployed."""
    import app.main as main_module

    async def no_worker(*_: object) -> None:
        return None

    main_module.work = no_worker  # type: ignore[attr-defined,assignment]
    return main_module.create_app()


@dataclass
class Results:
    reads: list[float] = field(default_factory=list)
    classes: list[float] = field(default_factory=list)
    turns: list[float] = field(default_factory=list)
    errors: Counter[str] = field(default_factory=Counter)
    lessons_kept: int = 0


async def sign_up(database: Database, settings: Settings, base: str) -> httpx.AsyncClient:
    """A teacher with a school, one class and consent, already signed in."""
    user_id, token = security.new_id("load"), security.new_token()
    async with database.sessions() as db:
        db.add(m.User(id=user_id, name="L", name_bn="ল", subject="Maths", years_teaching=1))
        await db.flush()
        new = OnboardingRequest(
            role="teacher",
            school=f"Load {user_id}",
            years="3-5",
            classes=[NewSection(class_level=7, section="A", students=STUDENTS)],
            topics=["fractions"],
            consent_signed_by="Head",
        )
        await onboard(db, SignedIn(user_id, "", ""), new)
        session = security.digest(token)
        expires = datetime.now(UTC) + SESSION_LIFE
        db.add(m.AuthSession(id=session, user_id=user_id, expires_at=expires, ip="", ua="load"))
        await db.commit()
    csrf = csrf_token(settings, session)
    return httpx.AsyncClient(
        base_url=base + "/api/v1",
        cookies={SESSION_COOKIE: token, CSRF_COOKIE: csrf},
        headers={"x-csrf-token": csrf},
        timeout=30,
    )


async def ask(client: httpx.AsyncClient, method: str, path: str, body: Any = None) -> Any:
    res = await client.request(method, path, json=body)
    res.raise_for_status()
    return res.json()["data"]


async def read(client: httpx.AsyncClient, path: str, results: Results) -> None:
    started = time.perf_counter()
    try:
        await ask(client, "GET", path)
    except httpx.HTTPError as exc:
        results.errors[f"read: {exc!r:.80}"] += 1
    results.reads.append(time.perf_counter() - started)


async def reading(clients: list[httpx.AsyncClient], seconds: int, results: Results) -> None:
    ends = time.monotonic() + seconds
    async with asyncio.TaskGroup() as group:
        while time.monotonic() < ends:
            group.create_task(read(random.choice(clients), random.choice(READS), results))  # noqa: S311
            await asyncio.sleep(1 / READS_PER_SECOND)


async def prepare_class(client: httpx.AsyncClient) -> tuple[str, list[bytes]]:
    section = (await ask(client, "GET", "/sections"))[0]["id"]
    made = await ask(client, "POST", "/tests", {"sectionId": section, "topic": "fractions"})

    def photos() -> list[bytes]:
        return [
            photograph(draw_sheet(made["id"], roll, ["?"] * 10), seed=roll)
            for roll in range(1, STUDENTS + 1)
        ]

    return made["id"], await asyncio.to_thread(photos)


async def check_class(
    client: httpx.AsyncClient, base: str, test_id: str, photos: list[bytes], results: Results
) -> None:
    started = time.monotonic()
    try:
        body = {"photos": [{"contentType": "image/jpeg", "size": len(p)} for p in photos]}
        targets = await ask(client, "POST", f"/tests/{test_id}/photos", body)
        for target, photo in zip(targets, photos, strict=True):
            res = await client.put(
                base + target["url"], content=photo, headers={"content-type": "image/jpeg"}
            )
            res.raise_for_status()
        await ask(client, "POST", f"/tests/{test_id}/process")
        while (  # noqa: ASYNC110  # another process does the work
            test := await ask(client, "GET", f"/tests/{test_id}")
        )["status"] == "processing":
            await asyncio.sleep(1)
        if test["sheetsUploaded"] != STUDENTS:
            results.errors[f"class: {test['sheetsUploaded']} of {STUDENTS} sheets read"] += 1
        results.classes.append(time.monotonic() - started)
    except httpx.HTTPError as exc:
        results.errors[f"class: {exc!r:.80}"] += 1


async def rehearse(
    client: httpx.AsyncClient, base: str, origin: str, seconds: int, results: Results
) -> None:
    new = {
        "topic": "fractions",
        "seats": {"sabbir": "FR-01"},
        "mode": "text",
        "difficulty": "typical",
        "minutes": 10,
    }
    try:
        lesson = (await ask(client, "POST", "/practise/sessions", new))["id"]
        url = (await ask(client, "POST", f"/practise/sessions/{lesson}/connect"))["url"]
        ends, count = time.monotonic() + seconds, 0
        async with connect(base.replace("http", "ws", 1) + url, origin=origin) as ws:  # type: ignore[arg-type]
            await ws.recv()
            while time.monotonic() < ends:
                count += 1
                text = "সাব্বির, রুটিটা দেখো।"
                line = {"type": "teacher_text", "key": f"k{count}", "bn": text, "en": text}
                started = time.perf_counter()
                await ws.send(json.dumps(line))
                while True:
                    message = json.loads(await asyncio.wait_for(ws.recv(), 30))
                    if message["type"] == "teacher_turn" and message["saved"]:
                        break
                results.turns.append(time.perf_counter() - started)
                await asyncio.sleep(random.uniform(4, 8))  # noqa: S311
        await ask(client, "POST", f"/practise/sessions/{lesson}/end")
        results.lessons_kept += 1
    except Exception as exc:  # every dropped lesson counts, whatever dropped it
        results.errors[f"lesson: {exc!r:.80}"] += 1


def p95(values: list[float]) -> float:
    return statistics.quantiles(values, n=20)[-1] if len(values) > 1 else (values or [0.0])[0]


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    parser.add_argument("--seconds", type=int, default=180)
    args = parser.parse_args()
    settings, results = get_settings(), Results()
    if settings.is_deployed:
        raise SystemExit("This makes 50 schools. Use a database of its own, with ENV=ci.")
    database = Database(settings.database_url)
    clients = [await sign_up(database, settings, args.base) for _ in range(TEACHERS)]
    print("drawing the answer sheets...")
    classes = [await prepare_class(c) for c in clients[:CLASSES]]
    print(f"running for {args.seconds} s")
    async with asyncio.TaskGroup() as group:
        group.create_task(reading(clients, args.seconds, results))
        for client, (test_id, photos) in zip(clients, classes, strict=False):
            group.create_task(check_class(client, args.base, test_id, photos, results))
        for client in clients[-LESSONS:]:
            origin = settings.allowed_origins[0]
            group.create_task(rehearse(client, args.base, origin, args.seconds, results))
    for client in clients:
        await client.aclose()
    await database.dispose()

    failed = sum(results.errors.values())
    total = len(results.reads) + CLASSES + LESSONS
    print(f"reads: {len(results.reads)}, p95 {p95(results.reads) * 1000:.0f} ms (limit 400)")
    slowest = max(results.classes, default=0)
    print(f"classes: {len(results.classes)} of {CLASSES}, slowest {slowest:.0f} s (limit 180)")
    print(f"lessons kept to the end: {results.lessons_kept} of {LESSONS}")
    print(f"lines answered: {len(results.turns)}, p95 {p95(results.turns) * 1000:.0f} ms")
    print(f"errors: {failed} of {total} {dict(results.errors)}")
    ok = (
        p95(results.reads) < READ_P95_SECONDS
        and failed / total < MAX_ERRORS
        and len(results.classes) == CLASSES
        and p95(results.classes) < CLASS_SECONDS
        and results.lessons_kept == LESSONS
    )
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    asyncio.run(main())
