"""What AI may cost: a school's month and a teacher's day."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import delete, select, update

from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.deps import CurrentUser
from app.jobs.worker import build_deps
from app.repositories.practise import DHAKA
from app.schemas.live import Say
from app.services import budget
from app.services.live_room import LiveRoom, Tools
from tests.integration.conftest import API, Outbox
from tests.integration.test_lessons import NEW, Heard, OneVoice

pytestmark = pytest.mark.usefixtures("fresh_db")

SCHOOL = "school-demo"
TEACHER = CurrentUser(id="tch-ashish", school_id=SCHOOL, role="teacher")
PHOTO = {"photos": [{"contentType": "image/jpeg", "size": 10}]}


async def spend(database: Database, usd: float, when: datetime | None = None) -> None:
    async with database.sessions() as db:
        call = m.AiCall(
            school_id=SCHOOL,
            user_id=TEACHER.id,
            feature="read_box.v1",
            model="claude-opus-5-5",
            input_tokens=1,
            output_tokens=1,
            cache_read_tokens=0,
            cost_usd=usd,
            latency_ms=1,
        )
        if when:
            call.created_at = when
        db.add(call)
        await db.commit()


async def new_test(api: AsyncClient) -> str:
    res = await api.post(API + "/tests", json={"sectionId": "7A", "topic": "fractions"})
    made: str = res.json()["data"]["id"]
    return made


async def test_a_school_below_its_budget_is_not_limited(
    api: AsyncClient, seeded_db: Database
) -> None:
    await spend(seeded_db, budget.SCHOOL_MONTHLY_USD - 0.01)
    await spend(seeded_db, 1000, datetime.now(UTC) - timedelta(days=32))  # last month's

    made = await api.post(API + "/practise/sessions", json=NEW | {"mode": "voice"})

    assert made.json()["data"]["mode"] == "voice"
    assert "notice" not in made.json()["data"]


async def test_over_budget_reading_and_writing_stop_with_a_friendly_message(
    api: AsyncClient, seeded_db: Database
) -> None:
    test_id = await new_test(api)
    await api.post(API + f"/tests/{test_id}/photos", json=PHOTO)
    await spend(seeded_db, budget.SCHOOL_MONTHLY_USD)
    async with seeded_db.sessions() as db:
        await db.execute(delete(m.ReteachPack))
        await db.commit()

    for path, body in (
        (f"/tests/{test_id}/photos", PHOTO),
        (f"/tests/{test_id}/process", None),
        ("/reteach/t-7a-fractions:generate", None),
    ):
        res = await api.post(API + path, json=body)
        assert (res.status_code, res.json()["error"]["code"]) == (429, "ai_budget"), path
        assert "this month" in res.json()["error"]["message"]


async def test_over_budget_practice_goes_on_in_text_without_paid_calls(
    api: AsyncClient, seeded_db: Database, api_app: FastAPI
) -> None:
    await spend(seeded_db, budget.SCHOOL_MONTHLY_USD)

    made = (await api.post(API + "/practise/sessions", json=NEW | {"mode": "voice"})).json()["data"]

    assert made["mode"] == "text"
    assert "text" in made["notice"]

    def asked(_: Any) -> Any:
        raise AssertionError("Claude was asked")

    found: Tools = api_app.state.classroom
    tools = Tools(seeded_db, found.storage, found.speech, asked)
    room = await LiveRoom.open(tools, TEACHER, made["id"])
    heard = Heard()
    await room.say(Say(type="teacher_text", key="k", bn="১/২ কেন?", en="Why 1/2?"), heard.send)
    assert heard.students


async def test_a_school_can_have_a_budget_of_its_own(api: AsyncClient, seeded_db: Database) -> None:
    async with seeded_db.sessions() as db:
        await db.execute(
            update(m.School)
            .where(m.School.id == SCHOOL)
            .values(settings=m.School.settings.op("||")({budget.SETTING: 5}))
        )
        await db.commit()
    await spend(seeded_db, 6)

    made = await api.post(API + "/practise/sessions", json=NEW)

    assert made.json()["data"]["notice"]


async def test_admins_are_told_once_at_80_and_once_at_100_percent(
    seeded_db: Database, api_settings: Settings, outbox: Outbox
) -> None:
    deps = build_deps(api_settings, seeded_db)

    async def notices() -> list[str]:
        async with seeded_db.sessions() as db:
            found = await db.execute(
                select(m.Notification.title).where(m.Notification.title.contains("AI budget"))
            )
            return list(found.scalars())

    await budget.warn_schools(deps)
    assert await notices() == []

    await spend(seeded_db, budget.SCHOOL_MONTHLY_USD * 0.8)
    await budget.warn_schools(deps)
    await budget.warn_schools(deps)
    assert len(await notices()) == 1

    await spend(seeded_db, budget.SCHOOL_MONTHLY_USD * 0.2)
    await budget.warn_schools(deps)
    await budget.warn_schools(deps)
    assert len(await notices()) == 2


async def test_spoken_lines_count_towards_the_budget(
    api: AsyncClient, seeded_db: Database, api_app: FastAPI
) -> None:
    made = (await api.post(API + "/practise/sessions", json=NEW | {"mode": "voice"})).json()["data"]
    found: Tools = api_app.state.classroom
    tools = replace(found, database=seeded_db, speech=OneVoice())
    room = await LiveRoom.open(tools, TEACHER, made["id"])

    await room.say(Say(type="teacher_text", key="k", bn="সাব্বির?", en="Sabbir?"), Heard().send)
    await room.heard_seconds(60)

    async with seeded_db.sessions() as db:
        calls = list((await db.execute(select(m.AiCall).order_by(m.AiCall.id))).scalars())
    assert [c.feature for c in calls] == ["text_to_speech", "speech_to_text"]
    assert all(0 < c.cost_usd < 0.1 for c in calls)


async def test_a_teacher_cannot_rehearse_more_than_three_hours_a_day(
    api: AsyncClient, seeded_db: Database
) -> None:
    long = {"duration_sec": budget.REHEARSAL_SECONDS_PER_DAY}

    async def taught(**values: Any) -> None:
        async with seeded_db.sessions() as db:
            await db.execute(
                update(m.PracticeSession).where(m.PracticeSession.id == "ps-01").values(**values)
            )
            await db.commit()

    await taught(**long, date=datetime.now(DHAKA).date() - timedelta(days=1))
    assert (await api.post(API + "/practise/sessions", json=NEW)).status_code == 200

    await taught(**long, date=datetime.now(DHAKA).date())
    res = await api.post(API + "/practise/sessions", json=NEW)

    assert (res.status_code, res.json()["error"]["code"]) == (429, "daily_limit")


async def test_a_teacher_cannot_add_more_than_200_photos_a_day(api: AsyncClient) -> None:
    test_id = await new_test(api)
    for _ in range(4):
        res = await api.post(
            API + f"/tests/{test_id}/photos", json={"photos": PHOTO["photos"] * 50}
        )
        assert res.status_code == 200, res.text

    res = await api.post(API + f"/tests/{test_id}/photos", json=PHOTO)

    assert (res.status_code, res.json()["error"]["code"]) == (429, "daily_limit")
