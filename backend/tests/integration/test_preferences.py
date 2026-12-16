"""What a teacher chooses in Settings has to happen."""

import io
import zipfile
from dataclasses import replace

import pytest
from fastapi import FastAPI
from httpx import AsyncClient

from app.config import Settings
from app.db.session import Database
from app.jobs.worker import build_deps
from app.services.coaching import score_session
from tests.integration.conftest import API, SignInAs
from tests.integration.test_lessons import NEW, teach
from tests.integration.test_reading import data
from tests.seed_data import sections

pytestmark = pytest.mark.usefixtures("fresh_db")

NAMES = [s.name for s in sections()["7A"].students]
SCREENS = (
    "/sections",
    "/sections/7A",
    "/tests/t-7a-fractions/results",
    "/rechecks/t-7a-fractions",
    "/reteach/t-7a-fractions",
)


async def shown(api: AsyncClient) -> list[str]:
    """Names that reach any screen a teacher might project."""
    text = "".join([(await api.get(API + path)).text for path in SCREENS])
    return [n for n in NAMES if n in text]


async def test_roll_numbers_instead_of_names_on_every_screen(api: AsyncClient) -> None:
    before = await shown(api)
    await data(api, "PATCH", "/me/preferences", {"rollOnly": True})
    hidden = await shown(api)
    student = (await data(api, "GET", "/sections/7A"))["students"][6]
    sheets = await data(api, "GET", "/tests/t-7a-fractions/sheets")
    export = await api.post(API + "/me/export")
    await data(api, "PATCH", "/me/preferences", {"rollOnly": False})

    assert len(before) == len(NAMES) and hidden == []
    assert student["name"] == "Roll 7" and "nameBn" not in student
    assert sheets[0]["name"] in NAMES  # the paper still has to reach the right child
    with zipfile.ZipFile(io.BytesIO(export.content)) as archive:
        assert NAMES[0] in archive.read("classes.json").decode()
    assert await shown(api) == before


@pytest.mark.parametrize(("turned_on", "status"), [(True, "pending"), (False, "not-shared")])
async def test_a_marked_lesson_goes_to_the_mentor_only_when_asked(
    api: AsyncClient,
    sign_in_as: SignInAs,
    seeded_db: Database,
    api_settings: Settings,
    api_app: FastAPI,
    turned_on: bool,
    status: str,
) -> None:
    await data(api, "PATCH", "/me/preferences", {"autoShare": turned_on})
    lesson_id = (await data(api, "POST", "/practise/sessions", NEW))["id"]
    deps = build_deps(api_settings, seeded_db)
    await teach(replace(api_app.state.classroom, database=seeded_db), lesson_id)
    await data(api, "POST", f"/practise/sessions/{lesson_id}/end")

    await score_session(deps, lesson_id)

    lesson = await data(api, "GET", f"/practise/sessions/{lesson_id}")
    inbox = await data(await sign_in_as("mentor"), "GET", "/mentor/inbox")
    assert lesson["mentorStatus"] == status
    assert (lesson_id in str(inbox)) is turned_on
