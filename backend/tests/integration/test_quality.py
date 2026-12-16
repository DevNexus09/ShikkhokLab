"""Answer boxes kept for quality checks: only with the separate consent, and never for good."""

import asyncio
import json
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import delete, select, update

from app.ai.claude import AIUsage
from app.ai.eval_coach import evaluate, reviewed
from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.jobs.quality import export
from app.jobs.schools import daily
from app.jobs.worker import build_deps
from app.services.coaching import score_session
from app.services.quality import picture_key
from app.storage import MissingFile, Storage
from tests.integration.conftest import API, SignInAs
from tests.integration.test_lessons import NEW, teach
from tests.integration.test_reading import data, photo_of, read, upload

pytestmark = pytest.mark.usefixtures("fresh_db")

SCHOOL = "school-demo"


@pytest.fixture
async def principal(sign_in_as: SignInAs) -> AsyncClient:
    return await sign_in_as("principal")


@pytest.fixture
async def unclear(api: AsyncClient, seeded_db: Database, api_settings: Settings) -> str:
    """The address of one unclear answer that was really photographed."""
    made = await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"})
    test_id = made["id"]
    await upload(api, test_id, photo_of(test_id, 1))
    doubt = (await read(api, build_deps(api_settings, seeded_db), test_id))["test"][
        "lowConfidence"
    ][0]
    return f"/tests/{test_id}/answers/{doubt['studentId']}/{doubt['questionNumber']}"


async def kept(database: Database) -> list[m.LabelledAnswer]:
    async with database.sessions() as db:
        return list((await db.execute(select(m.LabelledAnswer))).scalars())


async def agree(principal: AsyncClient) -> Any:
    return await data(principal, "POST", "/school/quality-consent", {"signedBy": "Head"})


async def test_nothing_is_kept_without_the_separate_consent(
    api: AsyncClient, unclear: str, seeded_db: Database
) -> None:
    await data(api, "PATCH", unclear, {"answer": "1/2"})

    assert await kept(seeded_db) == []


async def test_one_copy_with_the_last_label_and_no_student(
    api: AsyncClient, principal: AsyncClient, unclear: str, seeded_db: Database, storage: Storage
) -> None:
    assert (await agree(principal))["qualityConsentSignedBy"] == "Head"
    await data(api, "PATCH", unclear, {"answer": "1/3"})
    await data(api, "PATCH", unclear, {"answer": "1/2"})

    [copy] = await kept(seeded_db)
    assert (copy.answer, copy.question["number"]) == ("1/2", int(unclear.rsplit("/", 1)[1]))
    assert (await storage.get(picture_key(SCHOOL, copy.id))).startswith(b"\x89PNG")
    assert set(m.LabelledAnswer.__table__.columns.keys()) == {
        "id",
        "school_id",
        "question",
        "answer",
        "created_at",
    }


async def test_withdrawing_deletes_every_copy(
    api: AsyncClient, principal: AsyncClient, unclear: str, seeded_db: Database, storage: Storage
) -> None:
    await agree(principal)
    await data(api, "PATCH", unclear, {"answer": "1/2"})
    [copy] = await kept(seeded_db)

    account = await data(principal, "DELETE", "/school/quality-consent")
    await data(principal, "DELETE", "/school/quality-consent")  # asking again is fine
    await data(api, "PATCH", unclear, {"answer": "1/3"})

    assert "qualityConsentSignedBy" not in account and account["consentSignedBy"]
    assert await kept(seeded_db) == []
    with pytest.raises(MissingFile):
        await storage.get(picture_key(SCHOOL, copy.id))


async def test_withdrawing_while_a_teacher_confirms_leaves_nothing(
    api: AsyncClient, principal: AsyncClient, unclear: str, seeded_db: Database, storage: Storage
) -> None:
    for _ in range(5):
        await agree(principal)
        await asyncio.gather(
            data(api, "PATCH", unclear, {"answer": "1/2"}),
            data(principal, "DELETE", "/school/quality-consent"),
        )
        assert await kept(seeded_db) == []


async def test_copies_go_after_a_year(
    api: AsyncClient, principal: AsyncClient, unclear: str, seeded_db: Database, storage: Storage
) -> None:
    await agree(principal)
    await data(api, "PATCH", unclear, {"answer": "1/2"})
    [copy] = await kept(seeded_db)
    async with seeded_db.sessions() as db:
        await daily(db, storage)
        assert await storage.get(picture_key(SCHOOL, copy.id))
        await db.execute(
            update(m.LabelledAnswer).values(created_at=datetime.now(UTC) - timedelta(days=366))
        )
        await db.commit()
        await daily(db, storage)

    assert await kept(seeded_db) == []
    with pytest.raises(MissingFile):
        await storage.get(picture_key(SCHOOL, copy.id))


async def test_the_consent_for_student_data_comes_first(
    principal: AsyncClient, seeded_db: Database
) -> None:
    async with seeded_db.sessions() as db:
        await db.execute(delete(m.Consent))
        await db.commit()

    res = await principal.post(API + "/school/quality-consent", json={"signedBy": "Head"})

    assert (res.status_code, res.json()["error"]["code"]) == (409, "consent_required")


async def test_the_export_has_only_schools_that_agree(
    api: AsyncClient,
    principal: AsyncClient,
    unclear: str,
    seeded_db: Database,
    storage: Storage,
    tmp_path: Path,
) -> None:
    await agree(principal)
    await data(api, "PATCH", unclear, {"answer": "1/2"})

    async with seeded_db.sessions() as db:
        count = await export(db, storage, tmp_path / "boxes")
        await db.execute(delete(m.Consent).where(m.Consent.kind == "quality-checks"))
        after = await export(db, storage, tmp_path / "none")

    [label] = json.loads((tmp_path / "boxes" / "labels.json").read_text("utf-8"))
    assert (count, after) == (1, 0)
    assert label["answer"] == "1/2" and (tmp_path / "boxes" / label["box"]).exists()


async def test_the_coach_is_compared_on_reviewed_lessons_of_schools_that_agree(
    api: AsyncClient,
    sign_in_as: SignInAs,
    principal: AsyncClient,
    seeded_db: Database,
    api_settings: Settings,
    api_app: FastAPI,
) -> None:
    lesson_id = (await data(api, "POST", "/practise/sessions", NEW))["id"]
    await teach(replace(api_app.state.classroom, database=seeded_db), lesson_id)
    await data(api, "POST", f"/practise/sessions/{lesson_id}/end")
    deps = build_deps(api_settings, seeded_db)
    await score_session(deps, lesson_id)
    await data(api, "POST", f"/practise/sessions/{lesson_id}/share", {"note": ""})
    mentor = await sign_in_as("mentor")
    await data(
        mentor, "POST", f"/mentor/reviews/{lesson_id}", {"scores": {"clarity": 5}, "pins": []}
    )

    async with seeded_db.sessions() as db:
        before = await reviewed(db, 50)
        await agree(principal)
        found = await reviewed(db, 50)

    async def free(_: AIUsage) -> None: ...

    report = await evaluate(found, deps.coach(free))
    assert before == []
    assert [marks["clarity"] for _, marks in found] == [5]
    assert report.lessons == 1 and len(report.pairs) == 5
