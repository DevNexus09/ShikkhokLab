"""A rehearsal around its live part: start it, find the way in, end it."""

import time
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

from procrastinate import App
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import require
from app.config import Settings
from app.db import models as m
from app.deps import CurrentUser, not_found
from app.domain.classroom_engine import STUDENTS, SimState, create_sim
from app.errors import AppError
from app.jobs.queue import enqueue_scoring
from app.ratelimit import limit
from app.repositories import bank
from app.repositories.practise import DHAKA
from app.schemas.live import Lesson, LiveAddress, NewLesson
from app.services import budget, check, switches

LESSONS_PER_DAY = 30
DAY = 24 * 3600
# Coming back after a drop, and asking a failed coach again: plenty for a person.
TRIES_PER_HOUR, HOUR = 120, 3600
ADDRESS_SECONDS = 60
# A teacher who lost the connection can come back this long; then the lesson ends by itself.
IDLE_AFTER = timedelta(minutes=10)


async def own_row(
    db: AsyncSession, user: CurrentUser, session_id: str, *, lock: bool = False
) -> m.PracticeSession:
    require(user, "practice.run")
    row = await db.get(m.PracticeSession, session_id, with_for_update=lock, populate_existing=lock)
    if row is None or row.school_id != user.school_id or row.teacher_id != user.id:
        raise not_found("Practice session", session_id)
    return row


def _as_lesson(row: m.PracticeSession, notice: str | None = None) -> Lesson:
    sim = SimState.model_validate(row.live["sim"]) if row.live else create_sim({})
    return Lesson.model_validate(
        {
            "id": row.id,
            "topic": row.topic,
            "seats": {p: s.misconception_id for p, s in sim.students.items() if s.misconception_id},
            "mode": row.mode,
            "minutes": row.live["minutes"] if row.live else 10,
            "coachStatus": row.coach_status,
            "notice": notice,
        }
    )


async def start(db: AsyncSession, user: CurrentUser, new: NewLesson) -> Lesson:
    require(user, "practice.run")
    await limit(db, "lesson", user.id, LESSONS_PER_DAY, DAY)
    await budget.ensure_rehearsal_time(db, user)
    over_budget = await budget.used(db, user.school_id) >= 1
    voice_on = await switches.is_on(db, user.school_id, "voicePractice")
    if new.based_on_test_id is not None:
        await check.test(db, user, new.based_on_test_id)  # 404 unless it is the caller's own
    sim = create_sim(new.seats)
    entries = await bank.misconceptions(db, user.school_id)
    held = list(
        dict.fromkeys(s.misconception_id for s in sim.students.values() if s.misconception_id)
    )
    for entry_id in held:
        if entry_id not in entries or entries[entry_id].topic != new.topic:
            raise not_found("Misconception", entry_id)
    more = f" + {len(held) - 1} more" if len(held) > 1 else ""
    row = m.PracticeSession(
        id=security.new_id("ps"),
        school_id=user.school_id,
        teacher_id=user.id,
        based_on_test_id=new.based_on_test_id,
        title=f"Rehearsal: {entries[held[0]].title.en}{more}",
        topic=new.topic,
        misconception_ids=held,
        persona_ids=list(STUDENTS),
        date=datetime.now(DHAKA).date(),
        duration_sec=0,
        mode="text" if over_budget or not voice_on else new.mode,
        coach_status="live",
        live={
            "sim": sim.model_dump(by_alias=True),
            "difficulty": new.difficulty,
            "minutes": new.minutes,
            "connection": "",
            "lastKey": "",
        },
    )
    db.add(row)
    await db.commit()
    if over_budget:
        return _as_lesson(
            row, f"{budget.USED_UP} This lesson is in text, with the simpler practice class."
        )
    if new.mode == "voice" and not voice_on:
        return _as_lesson(
            row, "Voice is turned off for your school for now. This lesson is in text."
        )
    return _as_lesson(row)


async def lesson(db: AsyncSession, user: CurrentUser, session_id: str) -> Lesson:
    return _as_lesson(await own_row(db, user, session_id))


def _signature(settings: Settings, session_id: str, user_id: str, expires: int) -> str:
    secret = settings.session_secret.get_secret_value()
    return security.sign(secret, "live", f"{session_id}|{user_id}|{expires}")


async def address(
    db: AsyncSession, user: CurrentUser, settings: Settings, session_id: str
) -> LiveAddress:
    """The live connection may go to another host than the web app's, where its cookie is not sent.
    So the way in is a signed address, like the ones for uploads."""
    await limit(db, "lesson-connect", user.id, TRIES_PER_HOUR, HOUR)
    row = await own_row(db, user, session_id)
    if row.coach_status != "live":
        raise AppError(409, "lesson_over", "This lesson has ended.")
    expires = int(time.time()) + ADDRESS_SECONDS
    query = {
        "user": user.id,
        "expires": expires,
        "signature": _signature(settings, session_id, user.id, expires),
    }
    path = f"/api/v1/practise/sessions/{session_id}/live?{urlencode(query)}"
    return LiveAddress(url=settings.live_url.rstrip("/") + path)


def address_is_valid(
    settings: Settings, session_id: str, user_id: str, expires: int, signature: str
) -> bool:
    return expires > time.time() and security.same(
        signature, _signature(settings, session_id, user_id, expires)
    )


async def _last_heard(db: AsyncSession, session_id: str) -> int | None:
    """When anyone last spoke, or None if the teacher never did (students only ever answer)."""
    query = select(func.max(m.TranscriptTurn.t)).where(m.TranscriptTurn.session_id == session_id)
    return await db.scalar(query)


async def end(db: AsyncSession, user: CurrentUser, queue: App, session_id: str) -> Lesson:
    """Hands the lesson to the coach. Asking again changes nothing, unless the marking failed: then
    it is tried again."""
    await limit(db, "lesson-end", user.id, TRIES_PER_HOUR, HOUR)
    row = await own_row(db, user, session_id, lock=True)
    if row.coach_status == "live":
        last = await _last_heard(db, session_id)
        if last is None:
            raise AppError(409, "nothing_said", "Say something to the class before you end.")
        row.duration_sec = last + 1  # not until now: a forgotten open page is not practice
    if row.coach_status in ("live", "failed"):
        row.coach_status = "pending"
    result = _as_lesson(row)
    await db.commit()
    if result.coach_status == "pending":
        await enqueue_scoring(queue, session_id)
    return result


async def end_abandoned(db: AsyncSession, queue: App) -> None:
    """Lessons nobody came back to: marked if anything was taught, otherwise removed. Also puts
    back in the queue those that never reached it (each can wait there only once)."""
    query = (
        select(m.PracticeSession)
        .where(
            m.PracticeSession.coach_status.in_(("live", "pending")),
            m.PracticeSession.updated_at < datetime.now(UTC) - IDLE_AFTER,
        )
        .with_for_update(skip_locked=True)
    )
    to_mark = []
    for row in list((await db.execute(query)).scalars()):
        last = await _last_heard(db, row.id)
        if last is None:
            await db.execute(delete(m.PracticeSession).where(m.PracticeSession.id == row.id))
            continue
        if row.coach_status == "live":
            row.duration_sec, row.coach_status = last + 1, "pending"
        to_mark.append(row.id)
    await db.commit()
    for session_id in to_mark:
        await enqueue_scoring(queue, session_id)
