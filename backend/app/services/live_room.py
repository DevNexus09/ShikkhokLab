"""One live lesson: what the teacher says goes in, what the class does comes out.

Everything is saved after every turn, so a teacher whose connection drops can come back, on any
machine, to exactly where the lesson stood.
"""

import asyncio
import base64
import hashlib
import logging
import secrets
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, select, update

from app.ai.classroom import Room as Setting
from app.ai.classroom import Students
from app.ai.claude import AIRefusal
from app.ai.sheets import OnUsage
from app.ai.speech import SAY_USD_PER_CHARACTER, Speech
from app.db import models as m
from app.db.session import Database
from app.deps import CurrentUser
from app.domain import classroom_engine as engine
from app.domain.classroom_engine import Cast, Outcome, Proposal, SaidLine, SimState
from app.repositories import ai_calls, bank, content
from app.repositories.practise import turns_and_events
from app.schemas.bank import Misconception
from app.schemas.base import Bilingual, PersonaId
from app.schemas.live import Audio, Note, Ready, Say, ServerMessage, StudentTurn, TeacherTurn
from app.schemas.practise import (
    ClassMove,
    CueLines,
    KnowledgeStateEvent,
    PersonaLines,
    SimScript,
    TranscriptTurn,
)
from app.services import audit, budget, lessons, switches
from app.storage import MissingFile, Storage

logger = logging.getLogger(__name__)

MAX_LESSON_SECONDS = 45 * 60
MAX_LINES = 200  # from the teacher; a long lesson has about 60
Send = Callable[[ServerMessage], Awaitable[None]]


class RoomClosed(Exception):
    """This connection may not go on. `code` is the WebSocket close code."""

    code: int
    reason: str


class LessonOver(RoomClosed):
    code, reason = 4410, "This lesson has ended."


class OpenedElsewhere(RoomClosed):
    code, reason = 4409, "This lesson was opened in another window."


class LessonTooLong(RoomClosed):
    code, reason = 4408, "This lesson has reached its limit. End it to get your feedback."


@dataclass(frozen=True)
class Tools:
    database: Database
    storage: Storage
    speech: Speech
    students: Callable[[OnUsage], Students | None]  # None: the scripted class answers


@dataclass(frozen=True)
class Place:
    """Where the lesson stands."""

    sim: SimState
    turns: list[TranscriptTurn]
    events: list[KnowledgeStateEvent]
    last_key: str


def _plain_lines(held: Misconception) -> CueLines:
    """For a student whose misconception the script was not written about: lines that fit any."""

    def one(bn: str, en: str) -> list[Bilingual]:
        return [Bilingual(bn=bn, en=en)]

    return CueLines(
        holds=[held.ai_behaviour.says],
        stubborn=one("আমার তো এখনো আগেরটাই ঠিক মনে হচ্ছে।", "I still think my answer is right."),
        wavering=one("হুম... তাহলে কি আমি ভুল ভাবছিলাম?", "Hmm... so was I thinking about it wrongly?"),
        breakthrough=one("ওহ! এবার বুঝতে পেরেছি, কোথায় ভুল ছিল!", "Oh! Now I see where I went wrong!"),
        correct=one("এখন আমি এটা পারি, স্যার।", "I can do this one now, Sir."),
        why=one("কেন এমন হয়, স্যার?", "Why does it work like that, Sir?"),
        joke=one("স্যার, টিফিনের কি দেরি আছে?", "Sir, is it long until tiffin?"),
        repeat=one("স্যার, আবার একটু বলবেন?", "Sir, could you say that again?"),
    )


def cast_for(
    script: SimScript,
    names: dict[PersonaId, Bilingual],
    seats: dict[PersonaId, Misconception | None],
) -> Cast:
    lines = {
        p: _plain_lines(held)
        if held and held.id != engine.DEFAULT_SEATS[p]
        else getattr(script.lines, p)
        for p, held in seats.items()
    }
    return Cast(names=names, lines=PersonaLines.model_validate(lines))


class LiveRoom:
    """Belongs to one connection. Opening the lesson again elsewhere closes this one."""

    def __init__(
        self,
        tools: Tools,
        user: CurrentUser,
        row: m.PracticeSession,
        connection: str,
        cast: Cast,
        setting: Setting,
        place: Place,
        *,
        over_budget: bool,
        voice_on: bool,
    ) -> None:
        self._tools, self._user, self._connection = tools, user, connection
        self._cast, self._setting, self._place = cast, setting, place
        self._id, self._started = row.id, row.created_at
        self.speaks = row.mode == "voice" and voice_on and not over_budget
        usage = ai_calls.recorder(tools.database, user.school_id, user.id)
        self._students = None if over_budget else tools.students(usage)

    @classmethod
    async def open(cls, tools: Tools, user: CurrentUser, session_id: str) -> "LiveRoom":
        connection = secrets.token_hex(8)
        async with tools.database.sessions() as db:
            row = await lessons.own_row(db, user, session_id, lock=True)
            if row.coach_status != "live" or row.live is None:
                raise LessonOver
            live = row.live
            row.live = {**live, "connection": connection}
            turns, events = await turns_and_events(db, user.school_id, session_id)
            entries = await bank.misconceptions(db, user.school_id)
            personas = await bank.personas(db)
            script = SimScript.model_validate(await content.app_content(db, "simScript"))
            over_budget = await budget.used(db, user.school_id) >= 1
            voice_on = await switches.is_on(db, user.school_id, "voicePractice")
            await db.commit()
        sim = SimState.model_validate(live["sim"])
        seats = {p: entries.get(s.misconception_id or "") for p, s in sim.students.items()}
        return cls(
            tools,
            user,
            row,
            connection,
            cast_for(script, {p.id: p.name for p in personas}, seats),
            Setting(
                personas,
                [e for e in entries.values() if e.topic == row.topic],
                live["difficulty"],
            ),
            Place(sim, turns, events, live["lastKey"]),
            over_budget=over_budget,
            voice_on=voice_on,
        )

    def ready(self) -> Ready:
        return Ready(
            elapsed=self._elapsed(),
            last_key=self._place.last_key,
            turns=self._place.turns,
            events=self._place.events,
        )

    def _elapsed(self) -> int:
        return int((datetime.now(UTC) - self._started).total_seconds())

    async def still_here(self) -> None:
        """Keeps the lesson from being ended as abandoned. Raises when this connection may not go
        on, before anything is spent on it."""
        if self._elapsed() > MAX_LESSON_SECONDS:
            raise LessonTooLong
        async with self._tools.database.sessions() as db:
            here = (m.PracticeSession.id == self._id, m.PracticeSession.coach_status == "live")
            mine = m.PracticeSession.live["connection"].astext == self._connection
            kept = await db.execute(
                update(m.PracticeSession)
                .where(*here, mine)
                .values(updated_at=func.now())
                .returning(m.PracticeSession.id)
            )
            if kept.first() is None:
                live = await db.scalar(select(m.PracticeSession.id).where(*here))
                raise OpenedElsewhere if live else LessonOver
            await db.commit()

    async def say(self, line: Say, send: Send) -> None:
        """One teacher line: shown at once, answered, saved, and only then are the answers sent."""
        before = self._place
        if line.key == before.last_key:
            return  # sent again after a lost connection, but it had arrived
        await self.still_here()
        if sum(t.speaker == "teacher" for t in before.turns) >= MAX_LINES:
            raise LessonTooLong
        t = self._elapsed()
        if before.turns:
            t = max(t, before.turns[-1].t + 1)  # every turn has its own second: quotes point at it
        teacher = TranscriptTurn(
            id=f"{self._id}-{len(before.turns)}", t=t, speaker="teacher", bn=line.bn, en=line.en
        )
        await send(TeacherTurn(turn=teacher, key=line.key, saved=False, move=line.move))
        outcome, teacher_en, move = await self._react(line, teacher)
        teacher = teacher.model_copy(update={"en": teacher_en})
        answers = self._answers(outcome, t, len(before.turns) + 1)
        self._place = Place(
            outcome.state,
            [*before.turns, teacher, *(a.turn for a in answers)],
            [*before.events, *(a.event for a in answers if a.event)],
            line.key,
        )
        await self._save(before)
        await send(TeacherTurn(turn=teacher, key=line.key, saved=True, move=move))
        for answer in answers:
            await send(answer)
        for text in outcome.notes:
            await send(Note(text=text))
        if self.speaks:  # made side by side, sent in the order they are said
            async with asyncio.TaskGroup() as group:
                voices = [group.create_task(self._voice(a.turn)) for a in answers]
            for answer, voice in zip(answers, voices, strict=True):
                if mp3 := voice.result():
                    sound = base64.b64encode(mp3).decode()
                    await send(Audio(speaker=answer.turn.speaker, mp3=sound))

    async def _react(
        self, line: Say, teacher: TranscriptTurn
    ) -> tuple[Outcome, str, ClassMove | None]:
        """What the class does, what the teacher said in English, and the move it was."""
        sim = self._place.sim
        text = line.bn if line.bn == line.en else f"{line.bn} {line.en}"
        scripted = engine.respond(sim, text, line.move, teacher.t, self._cast)
        if self._students is None:
            return scripted, line.en, line.move
        try:
            found = await self._students.react(
                self._setting, sim, [*self._place.turns, teacher], line.move
            )
        except AIRefusal:
            await self._flag("refused")
            return engine.neutral(sim, teacher.t, self._cast), line.en, line.move
        except Exception:  # the lesson goes on with the scripted class, whatever went wrong
            logger.exception("no answer from Claude in lesson %s", self._id)
            return scripted, line.en, line.move
        teacher_en = line.en if line.en != line.bn else found.teacher_en.strip() or line.en
        move = line.move or found.move
        if found.flag != "none":
            await self._flag(found.flag)
        if found.flag == "unsafe":
            return engine.neutral(sim, teacher.t, self._cast), teacher_en, move
        outcome = engine.apply(
            sim,
            [SaidLine(r.persona, r.bn, r.en) for r in found.replies],
            [] if found.flag == "off_topic"
            else [Proposal(p.persona, p.misconception_id, p.to, p.cause) for p in found.proposals],
            teacher.t,
            self._cast,
            text=text,
            move=move,
            addressed=found.addressed,
        )  # fmt: skip
        return outcome, teacher_en, move

    async def _flag(self, why: str) -> None:
        """That it happened, not what was said: the transcript has that."""
        async with self._tools.database.sessions() as db:
            await audit.record(db, self._user, f"lesson-input-{why}", "session", self._id)

    def _answers(self, outcome: Outcome, t: int, position: int) -> list[StudentTurn]:
        """The replies as turns, each a little later than the one before, as they are shown."""
        answers = []
        for i, reply in enumerate(outcome.replies):
            t += max(1, round(reply.typing_ms / 1000))
            held = outcome.state.students[reply.speaker].misconception_id
            event = None
            if reply.change and held:
                event = KnowledgeStateEvent(
                    t=t,
                    persona_id=reply.speaker,
                    misconception_id=held,
                    change=reply.change,
                    cause=reply.cause,
                )
            turn = TranscriptTurn(
                id=f"{self._id}-{position + i}",
                t=t,
                speaker=reply.speaker,
                bn=reply.line.bn,
                en=reply.line.en,
            )
            answers.append(
                StudentTurn(turn=turn, typing_ms=reply.typing_ms, event=event, note=reply.note)
            )
        return answers

    async def _save(self, before: Place) -> None:
        now = self._place
        async with self._tools.database.sessions() as db:
            query = select(m.PracticeSession).where(m.PracticeSession.id == self._id)
            row = (await db.execute(query.with_for_update())).scalar_one_or_none()
            if row is None or row.coach_status != "live" or row.live is None:
                raise LessonOver
            if row.live["connection"] != self._connection:
                raise OpenedElsewhere
            row.live = {
                **row.live,
                "sim": now.sim.model_dump(by_alias=True),
                "lastKey": now.last_key,
            }
            db.add_all(
                m.TranscriptTurn(
                    session_id=self._id,
                    position=i,
                    id=turn.id,
                    t=turn.t,
                    speaker=turn.speaker,
                    bn=turn.bn,
                    en=turn.en,
                )
                for i, turn in enumerate(now.turns[len(before.turns) :], start=len(before.turns))
            )
            db.add_all(
                m.KnowledgeEvent(session_id=self._id, position=i, **dict(event))
                for i, event in enumerate(
                    now.events[len(before.events) :], start=len(before.events)
                )
            )
            await db.commit()

    async def heard_seconds(self, seconds: float) -> None:
        await self._paid("speech_to_text", seconds * self._tools.speech.listen_usd_per_second)

    async def _paid(self, feature: str, cost_usd: float) -> None:
        if not cost_usd:
            return
        user = self._user
        try:
            await ai_calls.record_speech(
                self._tools.database, user.school_id, user.id, feature, cost_usd
            )
        except Exception:  # a cost that is not counted must not stop the lesson
            logger.exception("the cost of %s was not saved", feature)

    async def _voice(self, turn: TranscriptTurn) -> bytes:
        """The line aloud, or nothing: it is on the screen too. Kept with the school's files, so a
        line said again is not made again."""
        speaker = next(p for p in engine.STUDENTS if p == turn.speaker)
        name = hashlib.sha256(f"{speaker}|{turn.bn}".encode()).hexdigest()
        key = f"{self._user.school_id}/voices/{name}.mp3"
        try:
            try:
                mp3 = await self._tools.storage.get(key)
            except MissingFile:
                mp3 = await self._tools.speech.say(speaker, turn.bn)
                if mp3:
                    await self._paid("text_to_speech", len(turn.bn) * SAY_USD_PER_CHARACTER)
                    await self._tools.storage.put(key, mp3, "audio/mpeg")
        except Exception:  # Google or the file store: the lesson goes on without this sound
            logger.exception("no voice for a line in lesson %s", self._id)
            return b""
        return mp3
