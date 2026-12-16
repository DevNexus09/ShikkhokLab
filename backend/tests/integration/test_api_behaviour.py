"""Behaviour the golden fixtures do not cover: errors, access, Sathi rules and the write paths."""

from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import delete

from app.db import models as m
from app.db.session import Database
from tests.integration.conftest import API, Outbox, SignInAs, ask_sathi


async def data(api: AsyncClient, url: str, **kwargs: Any) -> Any:
    res = await api.get(API + url, **kwargs)
    assert res.status_code == 200, res.text
    return res.json()["data"]


@pytest.mark.parametrize(
    ("url", "message"),
    [
        ("/tests/t-missing", 'Test "t-missing" was not found.'),
        ("/tests/t-missing/results", 'Test "t-missing" was not found.'),
        ("/practise/sessions/ps-99", 'Practice session "ps-99" was not found.'),
        ("/bank/XX-99", 'Misconception "XX-99" was not found.'),
        ("/sections/9Z", 'Class "9Z" was not found.'),
        ("/reteach/t-7a-decimals", 'Reteach pack for test "t-7a-decimals" was not found.'),
        ("/rechecks/t-missing", 'Re-check for test "t-missing" was not found.'),
        ("/prove/t-7b-fractions", 'Re-check results for test "t-7b-fractions" was not found.'),
    ],
)
async def test_not_found_uses_the_mock_wording(api: AsyncClient, url: str, message: str) -> None:
    res = await api.get(API + url)

    assert res.status_code == 404
    assert res.json() == {"error": {"code": "not_found", "message": message}}


async def test_bank_entry_id_is_case_insensitive(api: AsyncClient) -> None:
    assert (await data(api, "/bank/fr-01"))["id"] == "FR-01"


async def test_unknown_topic_is_rejected(api: AsyncClient) -> None:
    res = await api.get(API + "/sheets/geometry/questions")

    assert res.status_code == 422
    assert res.json()["error"]["code"] == "validation_error"


async def test_sathi_answers_a_suggested_question(api: AsyncClient) -> None:
    reply = await ask_sathi(api, "Which students still think 1/3 > 1/2?")

    assert reply["role"] == "sathi"
    assert reply["students"]  # teacher-level answer names students
    assert reply["id"].startswith("sathi-")


async def test_sathi_never_gives_principals_student_level_answers(sign_in_as: SignInAs) -> None:
    principal = await sign_in_as("principal")

    reply = await ask_sathi(principal, "Which students still think 1/3 > 1/2?")

    assert reply["text"] == "Principals see school-level figures only."
    assert "students" not in reply


async def test_sathi_admits_when_it_does_not_know(api: AsyncClient) -> None:
    reply = await ask_sathi(api, "What is the capital of Peru?")

    assert reply["text"].startswith("I don't know.")


async def test_sharing_puts_a_session_in_the_mentor_inbox(
    fresh_db: Database, api: AsyncClient, sign_in_as: SignInAs
) -> None:
    mentor = await sign_in_as("mentor")
    before = [i["session"]["id"] for i in await data(mentor, "/mentor/inbox")]

    first = await api.post(API + "/practise/sessions/ps-01/share")
    again = await api.post(API + "/practise/sessions/ps-01/share")

    after = await data(mentor, "/mentor/inbox")
    assert "ps-01" not in before
    assert first.status_code == again.status_code == 200
    assert [i["session"]["mentorStatus"] for i in after if i["session"]["id"] == "ps-01"] == [
        "pending"
    ]


async def test_the_share_note_reaches_the_mentor(
    fresh_db: Database, api: AsyncClient, sign_in_as: SignInAs
) -> None:
    body = {"note": " Was I too quick with Mitu? "}
    await api.post(API + "/practise/sessions/ps-01/share", json=body)

    inbox = await data(await sign_in_as("mentor"), "/mentor/inbox")

    notes = {i["session"]["id"]: i["note"] for i in inbox}
    assert notes["ps-01"] == "Was I too quick with Mitu?"


async def test_the_teacher_hears_about_a_review_unless_switched_off(
    fresh_db: Database, api: AsyncClient, sign_in_as: SignInAs, outbox: Outbox
) -> None:
    async with fresh_db.sessions() as db:
        teacher = await db.get_one(m.User, "tch-ashish")
        teacher.email, teacher.email_verified = "a@b.test", True
        await db.commit()
    mentor = await sign_in_as("mentor")
    review = {"scores": {}, "pins": [{"t": 115, "text": "Lovely."}]}

    for _ in range(2):  # the second one corrects the first
        await mentor.post(API + "/mentor/reviews/ps-04", json=review)
        await api.patch(API + "/me/preferences", json={"notifyMentor": False})

    [(to, text)] = outbox.messages
    assert to == "a@b.test" and "/app/practise/feedback/ps-04" in text
    titles = [n["title"] for n in await data(api, "/notifications")]
    assert titles.count("Shirin Akter reviewed your practice session") == 1
    saved = await data(mentor, "/practise/sessions/ps-04")
    assert len(saved["mentorComments"]) == 1


async def test_agreement_is_worked_out_for_a_school_without_stored_figures(
    fresh_db: Database, sign_in_as: SignInAs
) -> None:
    async with fresh_db.sessions() as db:
        await db.execute(delete(m.SchoolSnapshot))
        await db.commit()

    found = await data(await sign_in_as("mentor"), "/mentor/agreement")

    assert (found["percent"], found["reviews"]) == (90, 2)  # 1 of 2 x 5 marks changed
    assert sum(p["percent"] for p in found["trend"]) / len(found["trend"]) == 90


async def test_mentor_review_saves_scores_and_pins(
    fresh_db: Database, sign_in_as: SignInAs
) -> None:
    mentor = await sign_in_as("mentor")
    session = await data(mentor, "/practise/sessions/ps-04")
    scores = {i["key"]: i["score"] for i in session["coachScore"]["items"]}
    changed = {**scores, "inclusion": 5 if scores["inclusion"] != 5 else 4}
    pins = [{"t": 115, "text": "Lovely peer explanation."}, {"t": 10, "text": "Slow down here."}]

    res = await mentor.post(API + "/mentor/reviews/ps-04", json={"scores": changed, "pins": pins})

    saved = await data(mentor, "/practise/sessions/ps-04")
    assert res.status_code == 200
    assert saved["mentorStatus"] == "reviewed"
    assert saved["mentorScore"]["agreesWithCoach"] is False
    assert saved["mentorScore"]["adjustments"] == [
        {"key": "inclusion", "score": changed["inclusion"], "reason": ""}
    ]
    comments = {c["t"]: c for c in saved["mentorComments"]}
    assert comments[115]["keyMomentId"] == "km-04-2"  # pinned at a key moment's time
    assert "keyMomentId" not in comments[10]
    assert comments[115]["createdAt"].endswith("+06:00")


async def test_review_keeps_comments_not_tied_to_a_moment(
    fresh_db: Database, sign_in_as: SignInAs
) -> None:
    mentor = await sign_in_as("mentor")
    session = await data(mentor, "/practise/sessions/ps-02")
    scores = {i["key"]: i["score"] for i in session["coachScore"]["items"]}

    await mentor.post(
        API + "/mentor/reviews/ps-02", json={"scores": scores, "pins": [{"t": 196, "text": "Yes!"}]}
    )

    saved = await data(mentor, "/practise/sessions/ps-02")
    assert [c.get("t") for c in saved["mentorComments"]] == [None, 196]
    assert saved["mentorScore"]["agreesWithCoach"] is True


async def test_review_rejects_scores_outside_one_to_five(sign_in_as: SignInAs) -> None:
    res = await (await sign_in_as("mentor")).post(
        API + "/mentor/reviews/ps-04",
        json={"scores": {"questions": 6}, "pins": []},
    )

    assert res.status_code == 422


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("PATCH", "/me", {"subject": "Maths\x00"}),
        ("GET", "/tests/%00", None),
    ],
)
async def test_a_null_character_is_the_callers_mistake(
    api: AsyncClient, method: str, path: str, body: object
) -> None:
    """Postgres cannot store it. Found by tests/fuzz.py."""
    res = await api.request(method, API + path, json=body)

    assert (res.status_code, res.json()["error"]["code"]) == (422, "validation_error")
