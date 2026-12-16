"""Check for real: create a test, upload photos, read them in the worker, fix unclear reads."""

import asyncio
import json
from collections.abc import Sequence
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select, update

from app.ai.claude import AIInvalidOutput, AIUnavailable
from app.ai.fake import FakeSheetReader
from app.ai.sheets import Crop, Reads
from app.config import Settings
from app.db import models as m
from app.db.base import Base
from app.db.session import Database
from app.jobs import schools
from app.jobs.worker import build_deps, build_worker
from app.pipeline.process import Deps, process_test
from app.storage import MAX_UPLOAD_BYTES, MissingFile, Storage
from tests.integration.conftest import API, SignInAs
from tests.seed_data import raw
from tests.sheet_images import draw_sheet, photograph

pytestmark = pytest.mark.usefixtures("fresh_db")

GOLDEN = next(d for d in raw("diagnostics") if d["id"] == "t-7a-fractions")


async def data(api: AsyncClient, method: str, path: str, body: object = None) -> Any:
    res = await api.request(method, API + path, json=body)
    assert res.status_code == 200, res.text
    return res.json()["data"]


async def count(database: Database, model: type[Base]) -> int:
    async with database.sessions() as db:
        return await db.scalar(select(func.count()).select_from(model)) or 0


@pytest.fixture
def deps(api_settings: Settings, seeded_db: Database) -> Deps:
    return build_deps(api_settings, seeded_db)


@pytest.fixture
async def test_id(api: AsyncClient) -> str:
    created: str = (await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"}))[
        "id"
    ]
    return created


def photo_of(test_id: str, roll: int, **options: Any) -> bytes:
    sheet = draw_sheet(test_id, roll, ["?"] * 10, qr=options.pop("qr", True))
    return photograph(sheet, seed=roll, **options)


async def upload(api: AsyncClient, test_id: str, *photos: bytes) -> list[str]:
    body = {"photos": [{"contentType": "image/jpeg", "size": len(p)} for p in photos]}
    targets = await data(api, "POST", f"/tests/{test_id}/photos", body)
    for target, photo in zip(targets, photos, strict=True):
        res = await api.put(target["url"], content=photo, headers={"content-type": "image/jpeg"})
        assert res.status_code == 200, res.text
    return [t["id"] for t in targets]


async def read(api: AsyncClient, deps: Deps, test_id: str) -> Any:
    """Starts reading and does the worker's part here. Returns the results."""
    await data(api, "POST", f"/tests/{test_id}/process")
    await process_test(deps, test_id, "tch-ashish")
    return await data(api, "GET", f"/tests/{test_id}/results")


async def test_a_class_of_40_photos_gives_the_demo_class_results(
    api: AsyncClient, deps: Deps, test_id: str, seeded_db: Database, api_settings: Settings
) -> None:
    await upload(api, test_id, *(photo_of(test_id, roll) for roll in range(1, 41)))

    await data(api, "POST", f"/tests/{test_id}/process")
    worker = build_worker(api_settings, deps)
    async with worker.open_async():
        await worker.run_worker_async(wait=False, install_signal_handlers=False)

    test = (await data(api, "GET", f"/tests/{test_id}/results"))["test"]
    assert (test["status"], test["sheetsUploaded"]) == ("completed", 40)
    assert test["answers"] == GOLDEN["answers"]
    assert test["matches"] == GOLDEN["matches"]
    assert [(r["studentId"], r["questionNumber"], r["readAs"], r["alternatives"]) for r in
            test["lowConfidence"]] == [
        (r["studentId"], r["questionNumber"], r["readAs"], r["alternatives"])
        for r in GOLDEN["lowConfidence"]
    ]  # fmt: skip
    found = {(c["questionNumber"], c["answer"]): c for c in test["unmatchedClusters"]}
    for stored in GOLDEN["unmatchedClusters"]:
        cluster = found[(stored["questionNumber"], stored["answer"])]
        assert cluster["studentIds"] == stored["studentIds"]
        assert cluster["note"] == stored["note"]
    summary = {s["id"]: s for s in await data(api, "GET", "/tests")}[test_id]
    assert (summary["topMisconceptionId"], summary["topMisconceptionCount"]) == ("FR-01", 14)


async def test_running_the_job_again_adds_nothing(
    api: AsyncClient, deps: Deps, test_id: str, seeded_db: Database
) -> None:
    await upload(api, test_id, *(photo_of(test_id, roll) for roll in (1, 2, 3)))
    first = await read(api, deps, test_id)
    counted = [
        await count(seeded_db, t) for t in (m.StudentAnswer, m.UnmatchedCluster, m.AnswerSheet)
    ]

    async with seeded_db.sessions() as db:
        (await db.get_one(m.Diagnostic, test_id)).status = "processing"
        await db.commit()
    await process_test(deps, test_id, "tch-ashish")

    assert await data(api, "GET", f"/tests/{test_id}/results") == first
    assert counted == [
        await count(seeded_db, t) for t in (m.StudentAnswer, m.UnmatchedCluster, m.AnswerSheet)
    ]


async def test_every_unusable_photo_is_listed_with_its_reason(
    api: AsyncClient, deps: Deps, test_id: str
) -> None:
    await upload(
        api,
        test_id,
        photo_of(test_id, 1),
        photo_of(test_id, 2, qr=False),
        photo_of(test_id, 3, blur=4.5),
        photo_of("t-000000000000000000000000", 4),
        photo_of(test_id, 99),
        photo_of(test_id, 1),
        b"not a photo",
    )

    results = await read(api, deps, test_id)

    photos = await data(api, "GET", f"/tests/{test_id}/photos")
    assert [p.get("failure", p["status"]) for p in photos] == [
        "read",
        "no_qr",
        "blurry",
        "other_test",
        "unknown_roll",
        "duplicate_roll",
        "not_an_image",
    ]
    assert results["test"]["sheetsUploaded"] == 1
    assert len(results["secureStudents"]) <= 1  # the other 39 were not checked


async def test_teacher_says_whose_sheet_it_is(api: AsyncClient, deps: Deps, test_id: str) -> None:
    ids = await upload(api, test_id, photo_of(test_id, 1), photo_of(test_id, 2, qr=False))
    await read(api, deps, test_id)

    await data(api, "PATCH", f"/tests/{test_id}/photos/{ids[1]}", {"studentId": "7A-02"})
    results = await read(api, deps, test_id)

    assert {a["studentId"] for a in results["test"]["answers"]} == {"7A-01", "7A-02"}
    other_class = await api.patch(
        API + f"/tests/{test_id}/photos/{ids[1]}", json={"studentId": "7B-01"}
    )
    assert other_class.status_code == 409  # already read


async def test_no_usable_photo_ends_as_failed_and_can_be_retaken(
    api: AsyncClient, deps: Deps, test_id: str
) -> None:
    bad = await upload(api, test_id, b"not a photo")
    await data(api, "POST", f"/tests/{test_id}/process")
    await process_test(deps, test_id, "tch-ashish")
    failed = await data(api, "GET", f"/tests/{test_id}")
    await data(api, "DELETE", f"/tests/{test_id}/photos/{bad[0]}")
    await upload(api, test_id, photo_of(test_id, 1))

    results = await read(api, deps, test_id)

    assert failed["status"] == "failed"
    assert results["test"]["status"] == "completed"


class BusyFor(FakeSheetReader):
    """Claude is unavailable for one roll, or answers it with nonsense."""

    def __init__(self, roll: int, error: Exception) -> None:
        super().__init__()
        self.roll, self.error = roll, error

    async def read(self, roll: int, crops: Sequence[Crop]) -> tuple[Reads, Reads]:
        if roll == self.roll:
            raise self.error
        return await super().read(roll, crops)


async def test_when_claude_is_busy_the_read_sheets_are_kept_and_the_rest_retried(
    api: AsyncClient, deps: Deps, test_id: str, seeded_db: Database
) -> None:
    await upload(api, test_id, *(photo_of(test_id, roll) for roll in (1, 2, 3)))
    await data(api, "POST", f"/tests/{test_id}/process")
    busy = replace(deps, reader=lambda _: BusyFor(2, AIUnavailable("busy")))

    with pytest.raises(AIUnavailable):
        await process_test(busy, test_id, "tch-ashish")
    saved = await count(seeded_db, m.StudentAnswer)
    await process_test(deps, test_id, "tch-ashish")

    results = await data(api, "GET", f"/tests/{test_id}/results")
    assert saved == 3 * 400 + 20
    assert results["test"]["sheetsUploaded"] == 3


async def test_one_unreadable_answer_fails_only_its_sheet(
    api: AsyncClient, deps: Deps, test_id: str
) -> None:
    await upload(api, test_id, *(photo_of(test_id, roll) for roll in (1, 2)))
    await data(api, "POST", f"/tests/{test_id}/process")
    broken = replace(deps, reader=lambda _: BusyFor(2, AIInvalidOutput("nonsense")))

    await process_test(broken, test_id, "tch-ashish")

    photos = await data(api, "GET", f"/tests/{test_id}/photos")
    assert [p.get("failure", p["status"]) for p in photos] == ["read", "unreadable"]


async def test_progress_is_streamed_in_order_and_resumes(
    api: AsyncClient, deps: Deps, test_id: str
) -> None:
    await upload(api, test_id, photo_of(test_id, 1), photo_of(test_id, 2))
    await data(api, "POST", f"/tests/{test_id}/process")
    work = asyncio.create_task(process_test(deps, test_id, "tch-ashish"))

    async def listen(after: int = 0) -> list[tuple[int, dict[str, Any]]]:
        res = await api.get(API + f"/tests/{test_id}/events", headers={"last-event-id": str(after)})
        assert res.headers["content-type"].startswith("text/event-stream")
        blocks = [b for b in res.text.split("\n\n") if "data:" in b]
        fields = [dict(line.split(": ", 1) for line in b.splitlines()) for b in blocks]
        return [(int(f["id"]), json.loads(f["data"])) for f in fields]

    events = await listen()
    await work
    rest = await listen(events[2][0])

    percents = [e["percent"] for _, e in events]
    assert percents == sorted(percents) and percents[-1] == 100
    assert [e["kind"] for _, e in events][-1] == "completed"
    assert {e["stage"] for _, e in events} == {0, 1, 2, 3}
    assert rest == events[3:]


async def test_fixing_a_read_changes_who_holds_what(api: AsyncClient) -> None:
    """On the demo class: 7A-33's answer to Q1 was read as 1/3 (FR-01) but was really 1/2."""

    def holders(results: Any) -> list[str]:
        row = next(s for s in results["summary"] if s["misconception"]["id"] == "FR-01")
        return [s["id"] for s in row["students"]]

    before = await data(api, "GET", "/tests/t-7a-fractions/results")

    after = await data(api, "PATCH", "/tests/t-7a-fractions/answers/7A-33/1", {"answer": " ১/২ "})

    fixed = next(
        a for a in after["test"]["answers"] if (a["studentId"], a["questionNumber"]) == ("7A-33", 1)
    )
    assert (fixed["answer"], fixed["correct"], fixed["confidence"]) == ("1/2", True, "high")
    assert len(after["test"]["lowConfidence"]) == len(before["test"]["lowConfidence"]) - 1
    assert set(holders(after)) <= set(holders(before))
    evidence = [
        e["questionNumber"]
        for x in after["test"]["matches"]
        if x["studentId"] == "7A-33" and x["misconceptionId"] == "FR-01"
        for e in x["evidence"]
    ]
    assert 1 not in evidence


async def test_unclear_answer_shows_its_photo_to_its_teacher_only(
    api: AsyncClient, deps: Deps, test_id: str, sign_in_as: SignInAs
) -> None:
    await upload(api, test_id, photo_of(test_id, 1))
    doubt = (await read(api, deps, test_id))["test"]["lowConfidence"][0]
    url = API + f"/tests/{test_id}/crops/{doubt['studentId']}/{doubt['questionNumber']}"

    mine = await api.get(url)
    colleague = await (await sign_in_as("newTeacher")).get(url)

    assert doubt["hasPhoto"] is True
    assert mine.content.startswith(b"\x89PNG") and "no-store" in mine.headers["cache-control"]
    assert colleague.status_code == 404


async def test_naming_a_pattern_adds_a_draft_to_this_schools_bank(api: AsyncClient) -> None:
    cluster = GOLDEN["unmatchedClusters"][0]
    body = {"clusterId": cluster["id"], "title": "Multiplies to add", "description": "Why"}

    entry = await data(api, "POST", "/bank/drafts", body)
    again = await api.post(API + "/bank/drafts", json=body)

    results = await data(api, "GET", "/tests/t-7a-fractions/results")
    named = next(c for c in results["test"]["unmatchedClusters"] if c["id"] == cluster["id"])
    assert entry["title"]["en"] == "Multiplies to add"
    assert named["bankEntryId"] == entry["id"] and named["suggestedName"] == "Multiplies to add"
    assert entry["id"] in [b["id"] for b in await data(api, "GET", "/bank")]
    assert again.status_code == 409


async def test_one_printed_test_per_class_and_topic_until_it_is_read(
    api: AsyncClient, deps: Deps, test_id: str
) -> None:
    body = {"sectionId": "7A", "topic": "fractions"}
    again = await data(api, "POST", "/tests", body)
    await upload(api, test_id, photo_of(test_id, 1))
    await read(api, deps, test_id)

    later = await data(api, "POST", "/tests", body)
    sheets = await data(api, "GET", f"/tests/{later['id']}/sheets")

    assert again["id"] == test_id != later["id"]
    assert [s["roll"] for s in sheets] == list(range(1, 41))
    assert len({"".join(s["qr"]) for s in sheets}) == 40


async def test_upload_rules(api: AsyncClient, test_id: str, seeded_db: Database) -> None:
    url = API + f"/tests/{test_id}/photos"

    def one(content_type: str, size: int) -> dict[str, Any]:
        return {"photos": [{"contentType": content_type, "size": size}]}

    wrong_type = await api.post(url, json=one("image/gif", 10))
    too_big = await api.post(url, json=one("image/jpeg", MAX_UPLOAD_BYTES + 1))
    too_many = await api.post(url, json={"photos": one("image/jpeg", 1)["photos"] * 61})
    target = (await api.post(url, json=one("image/jpeg", 3))).json()["data"][0]["url"]
    jpeg = {"content-type": "image/jpeg"}
    lied = await api.put(target, content=b"longer than three", headers=jpeg)
    forged = await api.put(target.replace("size=3", "size=9"), content=b"123456789", headers=jpeg)
    async with seeded_db.sessions() as db:
        consent = await db.get_one(m.Consent, ("school-demo", "student-data"))
        await db.delete(consent)
        await db.commit()
    no_consent = await api.post(url, json=one("image/jpeg", 10))

    assert [r.status_code for r in (wrong_type, too_big, too_many)] == [422, 413, 422]
    assert [lied.status_code, forged.status_code] == [413, 403]
    assert no_consent.json()["error"]["code"] == "consent_required"


async def test_reading_needs_a_photo(api: AsyncClient, test_id: str) -> None:
    res = await api.post(API + f"/tests/{test_id}/process")

    assert res.json()["error"]["code"] == "no_photos"


async def test_photos_are_deleted_after_the_schools_days_and_answers_stay(
    api: AsyncClient, deps: Deps, test_id: str, seeded_db: Database, storage: Storage
) -> None:
    await upload(api, test_id, photo_of(test_id, 1), b"not a photo")
    before = await read(api, deps, test_id)
    async with seeded_db.sessions() as db:
        kept = [s.object_key for s in (await db.execute(select(m.AnswerSheet))).scalars()]
        await schools.daily(db, storage)
        assert all([await storage.get(k) for k in kept if k])  # not old enough yet
        school = await db.get_one(m.School, "school-demo")
        school.settings = {**school.settings, "deletePhotosAfterDays": 7}
        await db.execute(
            update(m.AnswerSheet).values(created_at=datetime.now(UTC) - timedelta(days=8))
        )
        await db.commit()

        await schools.daily(db, storage)

    for key in kept:
        with pytest.raises(MissingFile):
            await storage.get(key or "")
    after = await data(api, "GET", f"/tests/{test_id}/results")
    assert after["test"]["answers"] == before["test"]["answers"]
    assert [r.get("hasPhoto") for r in after["test"]["lowConfidence"]] == [None]
    assert len(await data(api, "GET", f"/tests/{test_id}/photos")) == 1


async def test_consent_form_is_stored_in_the_schools_own_folder(
    sign_in_as: SignInAs, seeded_db: Database
) -> None:
    admin = await sign_in_as("principal")
    target = await data(
        admin, "POST", "/school/consent/document", {"contentType": "application/pdf", "size": 4}
    )
    put = await admin.put(
        target["url"], content=b"%PDF", headers={"content-type": "application/pdf"}
    )
    body = {"signedBy": "Head", "documentKey": target["documentKey"]}

    await data(admin, "POST", "/school/consent", body)
    stolen = await admin.post(
        API + "/school/consent", json={**body, "documentKey": "school-other/consent/x.pdf"}
    )

    assert put.status_code == 200
    assert stolen.status_code == 404
    async with seeded_db.sessions() as db:
        consent = await db.get_one(m.Consent, ("school-demo", "student-data"))
    assert consent.document_key == target["documentKey"]


async def test_photos_cannot_be_changed_while_they_are_being_read(
    api: AsyncClient, test_id: str
) -> None:
    ids = await upload(api, test_id, photo_of(test_id, 1))
    await data(api, "POST", f"/tests/{test_id}/process")
    url = API + f"/tests/{test_id}/photos/{ids[0]}"

    removed = await api.delete(url)
    assigned = await api.patch(url, json={"studentId": "7A-02"})

    assert [r.json()["error"]["code"] for r in (removed, assigned)] == ["being_read"] * 2


async def test_only_a_photo_whose_student_is_unknown_can_be_assigned(
    api: AsyncClient, deps: Deps, test_id: str
) -> None:
    ids = await upload(api, test_id, photo_of(test_id, 1), photo_of(test_id, 2, blur=4.5))
    await read(api, deps, test_id)

    res = await api.patch(API + f"/tests/{test_id}/photos/{ids[1]}", json={"studentId": "7A-02"})

    assert res.json()["error"]["code"] == "take_again"


async def test_uploads_that_never_arrived_are_forgotten_after_a_day(
    api: AsyncClient, test_id: str, seeded_db: Database, storage: Storage
) -> None:
    body = {"photos": [{"contentType": "image/jpeg", "size": 5}]}
    await data(api, "POST", f"/tests/{test_id}/photos", body)
    arrived = await upload(api, test_id, photo_of(test_id, 1))
    async with seeded_db.sessions() as db:
        await db.execute(
            update(m.AnswerSheet).values(created_at=datetime.now(UTC) - timedelta(days=2))
        )
        await db.commit()
        await schools.daily(db, storage)

    assert [p["id"] for p in await data(api, "GET", f"/tests/{test_id}/photos")] == arrived
