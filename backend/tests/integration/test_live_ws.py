"""The live connection itself: who may open it, the order of messages, and when it is closed."""

import time
from collections.abc import Iterator
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.config import Settings
from app.db.session import Database
from app.deps import CSRF_COOKIE, CSRF_HEADER
from app.main import create_app
from tests.integration.conftest import API

ORIGIN = "http://localhost:5173"
NEW = {
    "topic": "fractions",
    "seats": {"sabbir": "FR-01"},
    "mode": "voice",
    "difficulty": "typical",
    "minutes": 5,
}


@pytest.fixture
def browser(fresh_db: Database, api_settings: Settings) -> Iterator[TestClient]:
    """Signed in as the demo teacher. The app runs as on a developer's machine, worker included."""
    with TestClient(create_app(api_settings)) as client:
        assert client.post(API + "/auth/demo", json={"role": "teacher"}).status_code == 200
        client.headers[CSRF_HEADER] = client.cookies[CSRF_COOKIE]
        yield client


@pytest.fixture
def lesson_id(browser: TestClient) -> str:
    made: str = browser.post(API + "/practise/sessions", json=NEW).json()["data"]["id"]
    return made


def address(browser: TestClient, lesson_id: str) -> str:
    res = browser.post(API + f"/practise/sessions/{lesson_id}/connect")
    url: str = res.json()["data"]["url"]
    return url


def open_lesson(browser: TestClient, url: str, origin: str = ORIGIN) -> Any:
    return browser.websocket_connect(url, headers={"origin": origin})


def say(text: str, key: str) -> dict[str, str]:
    return {"type": "teacher_text", "key": key, "bn": text, "en": text}


def closed_with(ws: Any) -> int:
    with pytest.raises(WebSocketDisconnect) as closed:
        while True:
            ws.receive_json()
    return closed.value.code


def test_a_lesson_from_first_word_to_marks(browser: TestClient, lesson_id: str) -> None:
    with open_lesson(browser, address(browser, lesson_id)) as ws:
        ready = ws.receive_json()
        ws.send_json(say("সাব্বির, রুটিটা দেখো।", "k1"))
        messages = [ws.receive_json() for _ in range(4)]

    assert (ready["type"], ready["turns"], ready["lastKey"]) == ("ready", [], "")
    assert [x["type"] for x in messages] == ["teacher_turn"] * 2 + ["student_turn"] * 2
    assert [x["saved"] for x in messages[:2]] == [False, True]
    assert messages[2]["event"]["change"] == "wavering"

    with open_lesson(browser, address(browser, lesson_id)) as ws:
        back = ws.receive_json()
    assert back["lastKey"] == "k1"
    assert back["turns"] == [messages[1]["turn"], messages[2]["turn"], messages[3]["turn"]]

    browser.post(API + f"/practise/sessions/{lesson_id}/end")
    path = API + f"/practise/sessions/{lesson_id}/lesson"
    for _ in range(100):  # the worker marks it
        status = browser.get(path).json()["data"]["coachStatus"]
        if status != "pending":
            break
        time.sleep(0.1)
    assert status == "ready"


def test_a_spoken_sentence_is_shown_as_it_is_heard_then_said(
    browser: TestClient, lesson_id: str
) -> None:
    with open_lesson(browser, address(browser, lesson_id)) as ws:
        ws.receive_json()
        ws.send_json({"type": "audio_start"})
        for _ in range(2):
            ws.send_bytes(b"\0" * 3200)
        ws.send_json({"type": "audio_end"})
        messages = [ws.receive_json()]
        while messages[-1]["type"] == "partial_transcript":
            messages.append(ws.receive_json())

        ws.send_json({"type": "audio_start"})
        ws.send_json({"type": "audio_end"})
        while messages[-1]["type"] != "error":
            messages.append(ws.receive_json())

    heard = [x["text"] for x in messages if x["type"] == "partial_transcript"]
    assert heard[:2] == ["আজ", "আজ আমরা"]
    said = next(x for x in messages if x["type"] == "teacher_turn")
    assert said["turn"]["bn"] == heard[-1]
    assert messages[-1]["code"] == "nothing_heard"


def test_only_our_own_pages_with_a_fresh_address_get_in(
    browser: TestClient, lesson_id: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    url = address(browser, lesson_id)
    query = {k: v[0] for k, v in parse_qs(urlsplit(url).query).items()}
    other_user = url.replace(query["user"], "tch-tanzila")
    other_lesson = url.replace(lesson_id, "ps-04")

    with open_lesson(browser, url, origin="https://evil.example") as ws:
        assert closed_with(ws) == 4403
    for bad in (url.split("?")[0], other_user, other_lesson, url[:-1] + "x"):
        with open_lesson(browser, bad) as ws:
            assert closed_with(ws) == 4403
    later = time.time() + 61
    monkeypatch.setattr("app.services.lessons.time.time", lambda: later)
    with open_lesson(browser, url) as ws:
        assert closed_with(ws) == 4403


def test_a_script_that_floods_the_lesson_is_cut_off(browser: TestClient, lesson_id: str) -> None:
    with open_lesson(browser, address(browser, lesson_id)) as ws:
        for i in range(20):
            ws.send_json(say("রাফি?", f"k{i}"))
        assert closed_with(ws) == 4429


def test_opening_the_microphone_over_and_over_is_cut_off_too(
    browser: TestClient, lesson_id: str
) -> None:
    with open_lesson(browser, address(browser, lesson_id)) as ws:
        for _ in range(20):
            ws.send_json({"type": "audio_start"})
            ws.send_json({"type": "audio_end"})
        assert closed_with(ws) == 4429


def test_a_window_is_told_when_the_lesson_is_opened_elsewhere(
    browser: TestClient, lesson_id: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.api.live.HEARTBEAT_SECONDS", 0.05)
    with open_lesson(browser, address(browser, lesson_id)) as first:
        first.receive_json()
        with open_lesson(browser, address(browser, lesson_id)):
            assert closed_with(first) == 4409


def test_a_microphone_that_goes_silent_does_not_hold_the_lesson(
    browser: TestClient, lesson_id: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.api.live.MAX_PAUSE_SECONDS", 0.05)
    with open_lesson(browser, address(browser, lesson_id)) as ws:
        ws.receive_json()
        ws.send_json({"type": "audio_start"})
        assert ws.receive_json()["code"] == "speech_unavailable"


@pytest.mark.parametrize("junk", ["hello", '{"type":"end_world"}', '{"type":"teacher_text"}'])
def test_junk_closes_the_connection(browser: TestClient, lesson_id: str, junk: str) -> None:
    with open_lesson(browser, address(browser, lesson_id)) as ws:
        ws.send_text(junk)
        assert closed_with(ws) == 4400


def test_the_address_names_the_host_set_for_live_lessons(
    fresh_db: Database, api_settings: Settings
) -> None:
    settings = api_settings.model_copy(update={"live_url": "wss://api.example/"})
    with TestClient(create_app(settings)) as client:
        client.post(API + "/auth/demo", json={"role": "teacher"})
        client.headers[CSRF_HEADER] = client.cookies[CSRF_COOKIE]
        made = client.post(API + "/practise/sessions", json=NEW).json()["data"]["id"]

        assert address(client, made).startswith(f"wss://api.example{API}/practise/sessions/{made}/")
