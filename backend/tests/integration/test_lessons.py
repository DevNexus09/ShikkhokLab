"""A rehearsal from start to marks, with stand-ins for Claude and Google."""

from collections.abc import AsyncIterator, Callable, Sequence
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import func, select, update

from app.ai.classroom import Room, StateChange, StudentLine, Students, TurnResult
from app.ai.claude import AIRefusal, AIUnavailable
from app.ai.coach import Lesson
from app.ai.fake import FakeCoach
from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.deps import CurrentUser
from app.domain.classroom_engine import BACK_TO_MATHS, SimState
from app.domain.rubric import InvalidMarks, Marks
from app.jobs.worker import build_deps, build_worker
from app.pipeline.process import Deps
from app.schemas.base import PersonaId
from app.schemas.live import Audio, Say, ServerMessage, StudentTurn, TeacherTurn
from app.schemas.practise import ClassMove, RubricEvidence, TranscriptTurn
from app.services.coaching import score_session
from app.services.lessons import end_abandoned
from app.services.live_room import LessonOver, LessonTooLong, LiveRoom, OpenedElsewhere, Tools
from tests.integration.conftest import API, SignInAs

pytestmark = pytest.mark.usefixtures("fresh_db")

TEACHER = CurrentUser(id="tch-ashish", school_id="school-demo", role="teacher")
NEW: dict[str, Any] = {
    "topic": "fractions",
    "seats": {"sabbir": "FR-01", "mitu": "FR-03"},
    "mode": "text",
    "difficulty": "typical",
    "minutes": 10,
    "basedOnTestId": "t-7a-fractions",
}


async def data(api: AsyncClient, method: str, path: str, body: object = None) -> Any:
    res = await api.request(method, API + path, json=body)
    assert res.status_code == 200, res.text
    return res.json()["data"]


@pytest.fixture
def tools(api_app: FastAPI, seeded_db: Database) -> Tools:
    found: Tools = api_app.state.classroom
    return replace(found, database=seeded_db)


@pytest.fixture
def deps(api_settings: Settings, seeded_db: Database) -> Deps:
    return build_deps(api_settings, seeded_db)


@pytest.fixture
async def lesson_id(api: AsyncClient) -> str:
    made: str = (await data(api, "POST", "/practise/sessions", NEW))["id"]
    return made


class Heard(list[ServerMessage]):
    async def send(self, message: ServerMessage) -> None:
        self.append(message)

    @property
    def students(self) -> list[StudentTurn]:
        return [x for x in self if isinstance(x, StudentTurn)]


def line(text: str, key: str = "k1", move: ClassMove | None = None) -> Say:
    return Say(type="teacher_text", key=key, bn=text, en=text, move=move)


class Played:
    """Plays what the test says Claude would play, and remembers what it was shown."""

    def __init__(self, result: TurnResult | Exception) -> None:
        self.result = result
        self.seen: list[tuple[Room, Sequence[TranscriptTurn]]] = []

    async def react(
        self, room: Room, sim: SimState, turns: Sequence[TranscriptTurn], move: ClassMove | None
    ) -> TurnResult:
        self.seen.append((room, turns))
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


def played_by(students: Students) -> Callable[[Any], Students]:
    return lambda _: students


def sabbir_wavers(**changes: Any) -> TurnResult:
    result = TurnResult(
        teacher_en="Look, two equal rotis.",
        move="model",
        addressed=None,
        flag="none",
        replies=[StudentLine(persona="sabbir", bn="হুম, ছোট দেখাচ্ছে।", en="Hmm, it looks small.")],
        proposals=[
            StateChange(
                persona="sabbir", misconception_id="FR-01", to="cleared", cause="Cut two rotis"
            )
        ],
    )
    return result.model_copy(update=changes)


async def count(database: Database, *where: Any) -> int:
    async with database.sessions() as db:
        return await db.scalar(select(func.count()).where(*where)) or 0


async def status_of(database: Database, lesson_id: str) -> str:
    async with database.sessions() as db:
        return (await db.get_one(m.PracticeSession, lesson_id)).coach_status


# ---------------------------------------------------------------- Starting


async def test_a_new_lesson_waits_to_be_taught_and_is_not_in_the_history(api: AsyncClient) -> None:
    before = await data(api, "GET", "/practise/sessions")

    made = await data(api, "POST", "/practise/sessions", NEW)

    assert made["coachStatus"] == "live"
    assert made["seats"] == NEW["seats"]
    assert await data(api, "GET", f"/practise/sessions/{made['id']}/lesson") == made
    assert await data(api, "GET", "/practise/sessions") == before
    assert (await api.get(API + f"/practise/sessions/{made['id']}")).status_code == 404


@pytest.mark.parametrize(
    ("change", "status"),
    [
        ({"seats": {"sabbir": "FR-99"}}, 404),
        ({"topic": "decimals"}, 404),  # FR-01 is about fractions
        ({"seats": {"sabbir": ""}}, 422),
        ({"seats": {"bob": "FR-01"}}, 422),
        ({"basedOnTestId": "t-nope"}, 404),
        ({"seats": {}, "basedOnTestId": None}, 200),
    ],
)
async def test_what_a_lesson_can_be_about(
    api: AsyncClient, change: dict[str, Any], status: int
) -> None:
    res = await api.post(API + "/practise/sessions", json=NEW | change)

    assert res.status_code == status


# ---------------------------------------------------------------- Teaching


async def test_what_is_said_is_saved_and_coming_back_goes_on_from_there(
    tools: Tools, lesson_id: str
) -> None:
    heard = Heard()
    room = await LiveRoom.open(tools, TEACHER, lesson_id)
    await room.say(line("সাব্বির, দুটো রুটি দেখো।"), heard.send)
    await room.say(line("সাব্বির, দুটো রুটি দেখো।"), heard.send)  # the same key: sent twice
    await room.say(line("দেখো, আরেকটা মডেল, সাব্বির।", key="k2"), heard.send)

    back = (await LiveRoom.open(tools, TEACHER, lesson_id)).ready()

    assert back.last_key == "k2"
    assert [t.speaker for t in back.turns if t.speaker == "teacher"] == ["teacher", "teacher"]
    assert [(e.persona_id, e.change) for e in back.events] == [
        ("sabbir", "wavering"),
        ("sabbir", "cleared"),
    ]
    assert [t for t in back.turns if t.speaker != "teacher"] == [s.turn for s in heard.students]
    times = [t.t for t in back.turns]
    assert times == sorted(set(times))  # each turn has its own second


async def test_opening_a_lesson_again_closes_the_first_window(tools: Tools, lesson_id: str) -> None:
    first = await LiveRoom.open(tools, TEACHER, lesson_id)
    second = await LiveRoom.open(tools, TEACHER, lesson_id)

    with pytest.raises(OpenedElsewhere):
        await first.say(line("রাফি?"), Heard().send)
    await second.say(line("রাফি?"), Heard().send)

    assert len((await LiveRoom.open(tools, TEACHER, lesson_id)).ready().turns) == 2


async def test_claudes_class_answers_within_the_rules(tools: Tools, lesson_id: str) -> None:
    claude, heard = Played(sabbir_wavers()), Heard()
    room = await LiveRoom.open(replace(tools, students=played_by(claude)), TEACHER, lesson_id)

    await room.say(line("দেখো, দুটো সমান রুটি।"), heard.send)

    [answer] = heard.students
    assert answer.event and answer.event.change == "wavering"  # asked for cleared: one step
    assert answer.event.cause == "Cut two rotis"
    said = [x for x in heard if isinstance(x, TeacherTurn)]
    assert [(x.saved, x.turn.en, x.move) for x in said] == [
        (False, "দেখো, দুটো সমান রুটি।", None),
        (True, "Look, two equal rotis.", "model"),
    ]
    [(setting, turns)] = claude.seen
    assert turns[-1].bn == "দেখো, দুটো সমান রুটি।"
    assert {b.topic for b in setting.bank} == {"fractions"}


async def test_a_window_that_lost_its_place_costs_nothing_more(
    tools: Tools, lesson_id: str
) -> None:
    claude = Played(sabbir_wavers())
    old = await LiveRoom.open(replace(tools, students=played_by(claude)), TEACHER, lesson_id)
    await LiveRoom.open(tools, TEACHER, lesson_id)

    with pytest.raises(OpenedElsewhere):
        await old.say(line("রাফি?"), Heard().send)
    with pytest.raises(OpenedElsewhere):
        await old.still_here()

    assert claude.seen == []


async def test_a_lesson_has_a_limit_of_lines(
    tools: Tools, lesson_id: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.services.live_room.MAX_LINES", 1)
    room = await LiveRoom.open(tools, TEACHER, lesson_id)
    await room.say(line("রাফি?"), Heard().send)

    with pytest.raises(LessonTooLong):
        await room.say(line("রাফি?", key="k2"), Heard().send)


async def test_a_quiet_teacher_with_the_page_open_is_not_gone(
    tools: Tools, api_app: FastAPI, seeded_db: Database, lesson_id: str
) -> None:
    room = await LiveRoom.open(tools, TEACHER, lesson_id)
    async with seeded_db.sessions() as db:
        old = datetime.now(UTC) - timedelta(minutes=11)
        await db.execute(update(m.PracticeSession).values(updated_at=old))
        await db.commit()

    await room.still_here()
    async with seeded_db.sessions() as db:
        await end_abandoned(db, api_app.state.queue)

    assert await status_of(seeded_db, lesson_id) == "live"


@pytest.mark.parametrize("flag", ["unsafe", "off_topic"])
async def test_a_flagged_line_changes_nobodys_mind_and_is_recorded(
    tools: Tools, lesson_id: str, seeded_db: Database, flag: str
) -> None:
    heard = Heard()
    claude = Played(sabbir_wavers(flag=flag))
    room = await LiveRoom.open(replace(tools, students=played_by(claude)), TEACHER, lesson_id)

    await room.say(line("..."), heard.send)

    assert [s.event for s in heard.students] == [None]
    if flag == "unsafe":
        assert heard.students[0].turn.bn == BACK_TO_MATHS.bn
    logged = (m.AuditLog.action == f"lesson-input-{flag}", m.AuditLog.resource_id == lesson_id)
    assert await count(seeded_db, *logged) == 1


@pytest.mark.parametrize(
    ("trouble", "answer"),
    [
        (AIRefusal("refused"), BACK_TO_MATHS.bn),
        (AIUnavailable("busy"), "হুম... তিন ভাগের টুকরোগুলো ছোট দেখাচ্ছে।"),
        (RuntimeError("a bug"), "হুম... তিন ভাগের টুকরোগুলো ছোট দেখাচ্ছে।"),
    ],
)
async def test_the_lesson_goes_on_when_claude_does_not_answer(
    tools: Tools, lesson_id: str, trouble: Exception, answer: str
) -> None:
    heard = Heard()
    broken = replace(tools, students=played_by(Played(trouble)))
    room = await LiveRoom.open(broken, TEACHER, lesson_id)

    await room.say(line("সাব্বির, রুটিটা দেখো।"), heard.send)

    assert heard.students[0].turn.bn.startswith(answer)


async def test_scripted_students_talk_about_the_misconception_they_hold(
    tools: Tools, api: AsyncClient
) -> None:
    held = next(b for b in await data(api, "GET", "/bank") if b["topic"] == "decimals")
    body = NEW | {"topic": "decimals", "seats": {"sabbir": held["id"]}, "basedOnTestId": None}
    made = await data(api, "POST", "/practise/sessions", body)
    heard = Heard()

    room = await LiveRoom.open(tools, TEACHER, made["id"])
    await room.say(line("সাব্বির, তুমি বলো।"), heard.send)

    assert heard.students[0].turn.bn == held["aiBehaviour"]["says"]["bn"]


class OneVoice:
    listen_usd_per_second = 0.0003

    def __init__(self) -> None:
        self.said: list[tuple[str, str]] = []

    async def listen(self, audio: AsyncIterator[bytes]) -> AsyncIterator[str]:
        yield ""

    async def say(self, persona: PersonaId, text: str) -> bytes:
        self.said.append((persona, text))
        return b"mp3"


async def test_in_voice_mode_each_line_is_spoken_and_made_only_once(
    tools: Tools, api: AsyncClient
) -> None:
    voice, heard = OneVoice(), Heard()
    for _ in range(2):
        made = await data(api, "POST", "/practise/sessions", NEW | {"mode": "voice"})
        room = await LiveRoom.open(replace(tools, speech=voice), TEACHER, made["id"])
        await room.say(line("সাব্বির?"), heard.send)

    sounds = [x for x in heard if isinstance(x, Audio)]
    assert [(x.speaker, x.mp3) for x in sounds] == [("sabbir", "bXAz"), ("sabbir", "bXAz")]
    assert voice.said == [("sabbir", heard.students[0].turn.bn)]


class BrokenFiles:
    async def get(self, key: str) -> bytes:
        raise ConnectionError("the file store is down")


async def test_the_lesson_goes_on_without_sound(tools: Tools, api: AsyncClient) -> None:
    heard = Heard()
    made = await data(api, "POST", "/practise/sessions", NEW | {"mode": "voice"})
    files: Any = BrokenFiles()
    room = await LiveRoom.open(replace(tools, storage=files), TEACHER, made["id"])

    await room.say(line("সাব্বির?"), heard.send)

    assert len(heard.students) == 1
    assert not [x for x in heard if isinstance(x, Audio)]


# ---------------------------------------------------------------- Ending and marks


async def teach(tools: Tools, lesson_id: str) -> None:
    room = await LiveRoom.open(tools, TEACHER, lesson_id)
    for i, text in enumerate(("সাব্বির, রুটিটা দেখো।", "সাব্বির, আবার রুটিটা দেখো।")):
        await room.say(line(text, key=f"k{i}"), Heard().send)


async def test_the_marks_arrive_and_count_everywhere(
    tools: Tools, api: AsyncClient, deps: Deps, lesson_id: str
) -> None:
    await teach(tools, lesson_id)
    before = await data(api, "GET", "/dashboard/teacher")

    ended = await data(api, "POST", f"/practise/sessions/{lesson_id}/end")
    again = await data(api, "POST", f"/practise/sessions/{lesson_id}/end")
    await score_session(deps, lesson_id)
    await score_session(deps, lesson_id)  # a job that runs twice

    assert ended["coachStatus"] == again["coachStatus"] == "pending"
    status = await data(api, "GET", f"/practise/sessions/{lesson_id}/lesson")
    assert status["coachStatus"] == "ready"
    marked = await data(api, "GET", f"/practise/sessions/{lesson_id}")
    assert marked["coachScore"]["overall"] == 3.2
    assert marked["title"].startswith("Rehearsal: ") and marked["title"].endswith(" + 1 more")
    assert [k["title"] for k in marked["keyMoments"]] == ["Sabbir clears FR-01"]
    assert marked["keyMoments"][0]["turnId"] in {t["id"] for t in marked["transcript"]}
    assert (await data(api, "GET", "/practise/sessions"))[0]["id"] == lesson_id
    after = await data(api, "GET", "/dashboard/teacher")
    assert after["sessionCount"] == before["sessionCount"] + 1


async def test_an_ended_lesson_cannot_be_added_to(
    tools: Tools, api: AsyncClient, lesson_id: str
) -> None:
    await teach(tools, lesson_id)
    left_open = await LiveRoom.open(tools, TEACHER, lesson_id)
    await data(api, "POST", f"/practise/sessions/{lesson_id}/end")

    with pytest.raises(LessonOver):
        await left_open.say(line("রাফি?", key="late"), Heard().send)
    with pytest.raises(LessonOver):
        await LiveRoom.open(tools, TEACHER, lesson_id)
    res = await api.post(API + f"/practise/sessions/{lesson_id}/connect")
    assert (res.status_code, res.json()["error"]["code"]) == (409, "lesson_over")


async def test_a_lesson_where_nothing_was_said_cannot_be_marked(
    api: AsyncClient, lesson_id: str
) -> None:
    res = await api.post(API + f"/practise/sessions/{lesson_id}/end")

    assert (res.status_code, res.json()["error"]["code"]) == (409, "nothing_said")


class SloppyCoach(FakeCoach):
    """Misquotes in its first `tries`, and marks only the first `areas`."""

    def __init__(self, tries: int = 1, areas: int = 5) -> None:
        self.tries, self.areas = tries, areas
        self.told: list[Sequence[str]] = []

    async def mark(self, lesson: Lesson, wrong_quotes: Sequence[str] = ()) -> Marks:
        self.told.append(wrong_quotes)
        marks = await super().mark(lesson)
        items = marks.items[: self.areas]
        if len(self.told) <= self.tries:
            wrong = [RubricEvidence(t=0, quote="Nobody said this")]
            items = [items[0].model_copy(update={"evidence": wrong}), *items[1:]]
        return replace(marks, items=items)


def marked_by(coach: FakeCoach) -> Callable[[Any], FakeCoach]:
    return lambda _: coach


@pytest.mark.parametrize(("tries", "kept"), [(1, 1), (2, 0)])
async def test_a_made_up_quote_is_asked_again_once_then_dropped(
    tools: Tools, api: AsyncClient, deps: Deps, lesson_id: str, tries: int, kept: int
) -> None:
    await teach(tools, lesson_id)
    await data(api, "POST", f"/practise/sessions/{lesson_id}/end")
    coach = SloppyCoach(tries)

    await score_session(replace(deps, coach=marked_by(coach)), lesson_id)

    assert coach.told == [(), ["Nobody said this"]]
    marked = await data(api, "GET", f"/practise/sessions/{lesson_id}")
    assert len(marked["coachScore"]["items"][0]["evidence"]) == kept


async def test_when_marking_fails_the_teacher_can_ask_again(
    tools: Tools, api: AsyncClient, deps: Deps, lesson_id: str, api_settings: Settings
) -> None:
    await teach(tools, lesson_id)
    path = f"/practise/sessions/{lesson_id}"
    await data(api, "POST", f"{path}/end")
    with pytest.raises(InvalidMarks, match="clarity"):
        await score_session(replace(deps, coach=marked_by(SloppyCoach(0, areas=4))), lesson_id)

    for coach, then in ((SloppyCoach(0, areas=4), "failed"), (FakeCoach(), "ready")):
        await data(api, "POST", f"{path}/end")
        worker = build_worker(api_settings, replace(deps, coach=marked_by(coach)))
        async with worker.open_async():
            await worker.run_worker_async(wait=False, install_signal_handlers=False)
        assert (await data(api, "GET", f"{path}/lesson"))["coachStatus"] == then


async def test_lessons_nobody_came_back_to_are_marked_or_removed(
    tools: Tools, api: AsyncClient, api_app: FastAPI, seeded_db: Database, lesson_id: str
) -> None:
    taught = lesson_id
    empty, fresh = [(await data(api, "POST", "/practise/sessions", NEW))["id"] for _ in range(2)]
    await teach(tools, taught)
    async with seeded_db.sessions() as db:
        await db.execute(
            update(m.PracticeSession)
            .where(m.PracticeSession.id.in_((taught, empty)))
            .values(updated_at=datetime.now(UTC) - timedelta(minutes=11))
        )
        await db.commit()

    async with seeded_db.sessions() as db:
        await end_abandoned(db, api_app.state.queue)

    assert await status_of(seeded_db, taught) == "pending"
    assert await count(seeded_db, m.PracticeSession.id == empty) == 0
    assert await status_of(seeded_db, fresh) == "live"


async def test_a_new_teachers_readiness_counts_their_own_lessons(
    sign_in_as: SignInAs, tools: Tools, deps: Deps
) -> None:
    new_teacher = await sign_in_as("newTeacher")
    before = await data(new_teacher, "GET", "/practise/readiness")
    made = await data(new_teacher, "POST", "/practise/sessions", NEW | {"basedOnTestId": None})
    me = replace(TEACHER, id="tch-tanzila", role="newTeacher")
    room = await LiveRoom.open(tools, me, made["id"])
    await room.say(line("রাফি, তুমি বলো।"), Heard().send)
    await data(new_teacher, "POST", f"/practise/sessions/{made['id']}/end")

    await score_session(deps, made["id"])

    after = await data(new_teacher, "GET", "/practise/readiness")
    assert after["scores"] == [*before["scores"], 3.0]
