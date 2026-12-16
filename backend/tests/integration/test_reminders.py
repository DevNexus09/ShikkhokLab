"""The re-check reminder, the Sunday summary, and both by SMS."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy import delete, select, update

from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.jobs.worker import build_deps
from app.pipeline.process import Deps
from app.services.reminders import send_due
from tests.integration.conftest import Outbox
from tests.integration.test_pilot import as_real_school

pytestmark = pytest.mark.usefixtures("fresh_db")

NOW = datetime(2026, 12, 16, 2, tzinfo=UTC)  # a Wednesday
TEACHER = "tch-ashish"


@pytest.fixture
def deps(api_settings: Settings, seeded_db: Database, outbox: Outbox) -> Deps:
    return replace(build_deps(api_settings, seeded_db), notifier=outbox)


async def given(database: Database, pack_days: int, **preferences: Any) -> None:
    """A real school whose one reteach pack is this old and has no re-check."""
    await as_real_school(database)
    async with database.sessions() as db:
        await db.execute(update(m.Diagnostic).values(recheck_id=None))
        await db.execute(delete(m.ReCheck))
        await db.execute(delete(m.Notification))
        await db.execute(update(m.ReteachPack).values(created_at=NOW - timedelta(days=pack_days)))
        user = await db.get_one(m.User, TEACHER)
        user.preferences = {**user.preferences, "notifyWeekly": False, **preferences}
        user.phone = "+8801700000001"
        user.email, user.email_verified = "teacher@example.com", True
        await db.commit()


async def titles(database: Database) -> list[str]:
    async with database.sessions() as db:
        query = select(m.Notification.title).where(m.Notification.user_id == TEACHER)
        return list((await db.execute(query)).scalars())


async def test_two_weeks_after_a_reteach_once(
    deps: Deps, seeded_db: Database, outbox: Outbox
) -> None:
    await given(seeded_db, 14)

    await send_due(deps, NOW)
    await send_due(deps, NOW + timedelta(days=1))

    found = await titles(seeded_db)
    assert found and len(found) == len(set(found))
    assert all("time for the re-check of" in t and " in 7" in t for t in found)
    assert len(outbox.messages) == len(found)  # by email only: they did not ask for SMS
    assert "/app/prove?test=" in outbox.messages[0][1]


@pytest.mark.parametrize("days", [13, 22])
async def test_not_too_early_and_not_for_old_ones(
    deps: Deps, seeded_db: Database, days: int
) -> None:
    await given(seeded_db, days)

    await send_due(deps, NOW)

    assert await titles(seeded_db) == []


async def test_turned_off_means_off(deps: Deps, seeded_db: Database, outbox: Outbox) -> None:
    await given(seeded_db, 14, notifyRecheck=False, notifySms=True)

    await send_due(deps, NOW)

    assert (await titles(seeded_db), outbox.messages) == ([], [])


async def test_the_summary_is_for_last_week_and_also_by_sms(
    deps: Deps, seeded_db: Database, outbox: Outbox
) -> None:
    await given(seeded_db, 0, notifyWeekly=True, notifySms=True)
    async with seeded_db.sessions() as db:
        # Sunday was the 13th: the 12th counts, the 13th belongs to the next summary.
        await db.execute(update(m.Diagnostic).values(date=datetime(2026, 12, 13).date()))
        await db.execute(
            update(m.Diagnostic)
            .where(m.Diagnostic.id == "t-7a-fractions")
            .values(date=datetime(2026, 12, 12).date())
        )
        await db.execute(update(m.PracticeSession).values(date=datetime(2026, 12, 5).date()))
        await db.execute(update(m.Membership).values(created_at=datetime(2026, 1, 1, tzinfo=UTC)))
        await db.commit()

    await send_due(deps, NOW)
    await send_due(deps, NOW)

    assert await titles(seeded_db) == ["Your week: 1 test read, 0 rehearsals"]
    phones = [text for to, text in outbox.messages if to == "+8801700000001"]
    assert len(phones) == 1 and "/app/dashboard" in phones[0]


async def test_the_sample_school_gets_none(deps: Deps, seeded_db: Database) -> None:
    await given(seeded_db, 14, notifyWeekly=True)
    async with seeded_db.sessions() as db:
        school = await db.get_one(m.School, "school-demo")
        school.settings = {**school.settings, "isDemo": True}
        await db.commit()

    await send_due(deps, NOW)

    assert await titles(seeded_db) == []
