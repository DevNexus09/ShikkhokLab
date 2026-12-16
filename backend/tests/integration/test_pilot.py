"""The figures the pilot is judged by, and what can be turned off for one school."""

from dataclasses import replace
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import delete, update

from app.db import models as m
from app.db.session import Database
from app.services.live_room import LiveRoom
from tests.integration.conftest import API
from tests.integration.test_budget import TEACHER, spend
from tests.integration.test_lessons import NEW
from tests.integration.test_reading import data

pytestmark = pytest.mark.usefixtures("fresh_db")


async def as_real_school(database: Database, **settings: Any) -> None:
    async with database.sessions() as db:
        school = await db.get_one(m.School, "school-demo")
        school.settings = {**school.settings, "isDemo": False, **settings}
        await db.commit()


async def test_the_sample_school_is_left_out(staff: AsyncClient) -> None:
    assert await data(staff, "GET", "/admin/pilot") == []


async def test_figures_of_a_school(staff: AsyncClient, seeded_db: Database) -> None:
    await as_real_school(seeded_db)
    await spend(seeded_db, 10)

    [school] = await data(staff, "GET", "/admin/pilot")

    async with seeded_db.sessions() as db:
        await db.execute(update(m.PracticeSession).values(coach_status="failed"))
        await db.commit()
    [unmarked] = await data(staff, "GET", "/admin/pilot")

    assert school["teachers"] == 2
    assert school["aiUsdPerTeacher"] == 5
    assert school["activeThisWeek"] == 1  # only one of them has made a test or a lesson
    assert school["finishedALoop"] == 1
    assert school["misconceptionsCleared"] > 0
    assert unmarked["finishedALoop"] == 0


async def test_a_school_where_nothing_happened_yet(staff: AsyncClient, seeded_db: Database) -> None:
    await as_real_school(seeded_db)
    async with seeded_db.sessions() as db:
        for table in (m.PracticeSession, m.ReCheck, m.ReteachPack, m.Diagnostic):
            await db.execute(delete(table))
        await db.commit()

    [school] = await data(staff, "GET", "/admin/pilot")

    assert list(school.values())[3:] == [0, 0, 0, 0, 0]


async def test_voice_off_means_text_with_a_notice(
    api: AsyncClient, staff: AsyncClient, seeded_db: Database, api_app: FastAPI
) -> None:
    open_already = await data(api, "POST", "/practise/sessions", NEW | {"mode": "voice"})
    changed = await data(staff, "PATCH", "/admin/schools/school-demo", {"voicePractice": False})

    lesson = await data(api, "POST", "/practise/sessions", NEW | {"mode": "voice"})
    typed = await data(api, "POST", "/practise/sessions", NEW | {"mode": "text"})
    tools = replace(api_app.state.classroom, database=seeded_db)
    room = await LiveRoom.open(tools, TEACHER, open_already["id"])

    assert (changed["voicePractice"], changed["aiSathi"], changed["monthBudgetUsd"]) == (
        False,
        True,
        100,
    )
    assert lesson["mode"] == "text" and "turned off" in lesson["notice"]
    assert "notice" not in typed
    assert room.speaks is False


async def test_sathi_off_is_a_message_and_costs_nothing(
    api: AsyncClient, staff: AsyncClient, seeded_db: Database
) -> None:
    await as_real_school(seeded_db)
    await data(staff, "PATCH", "/admin/schools/school-demo", {"aiSathi": False})

    res = await api.post(API + "/sathi/messages", json={"question": "Who needs help?"})

    assert (res.status_code, res.json()["error"]["code"]) == (403, "turned_off")
