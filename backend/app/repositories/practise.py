from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.practise import KnowledgeStateEvent, PracticeSession, TranscriptTurn

# Bangladesh Standard Time. Bangladesh has no daylight saving, so a fixed offset is exact.
DHAKA = timezone(timedelta(hours=6), "BST")


def dhaka_iso(moment: datetime) -> str:
    """ISO 8601 in Dhaka time, e.g. 2026-11-25T15:05:00+06:00."""
    return moment.astimezone(DHAKA).isoformat(timespec="seconds")


def _turn(t: m.TranscriptTurn) -> dict[str, Any]:
    return {
        "id": t.id,
        "t": t.t,
        "speaker": t.speaker,
        "bn": t.bn,
        "en": t.en,
        "misconceptionId": t.misconception_id,
    }


def _event(e: m.KnowledgeEvent) -> dict[str, Any]:
    return {
        "t": e.t,
        "personaId": e.persona_id,
        "misconceptionId": e.misconception_id,
        "change": e.change,
        "cause": e.cause,
    }


async def turns_and_events(
    db: AsyncSession, school_id: str, session_id: str
) -> tuple[list[TranscriptTurn], list[KnowledgeStateEvent]]:
    """What was said in a session, whether or not it is marked yet."""
    here = (m.PracticeSession.id == session_id, m.PracticeSession.school_id == school_id)
    turns = await db.execute(
        select(m.TranscriptTurn)
        .join(m.PracticeSession)
        .where(*here)
        .order_by(m.TranscriptTurn.position)
    )
    events = await db.execute(
        select(m.KnowledgeEvent)
        .join(m.PracticeSession)
        .where(*here)
        .order_by(m.KnowledgeEvent.position)
    )
    return (
        [TranscriptTurn.model_validate(_turn(t)) for t in turns.scalars()],
        [KnowledgeStateEvent.model_validate(_event(e)) for e in events.scalars()],
    )


async def sessions(
    db: AsyncSession, school_id: str, session_id: str | None = None
) -> list[PracticeSession]:
    """Marked practice sessions in full (oldest first), or just one when session_id is given."""
    query = select(m.PracticeSession).where(
        m.PracticeSession.school_id == school_id, m.PracticeSession.coach_status == "ready"
    )
    if session_id is not None:
        query = query.where(m.PracticeSession.id == session_id)
    order = (m.PracticeSession.date, m.PracticeSession.created_at, m.PracticeSession.id)
    rows = list((await db.execute(query.order_by(*order))).scalars())
    ids = [s.id for s in rows]
    if not ids:
        return []
    parts: dict[str, dict[str, list[dict[str, Any]]]] = defaultdict(lambda: defaultdict(list))

    for t in (
        await db.execute(
            select(m.TranscriptTurn)
            .where(m.TranscriptTurn.session_id.in_(ids))
            .order_by(m.TranscriptTurn.position)
        )
    ).scalars():
        parts[t.session_id]["transcript"].append(_turn(t))
    for e in (
        await db.execute(
            select(m.KnowledgeEvent)
            .where(m.KnowledgeEvent.session_id.in_(ids))
            .order_by(m.KnowledgeEvent.position)
        )
    ).scalars():
        parts[e.session_id]["knowledgeEvents"].append(_event(e))
    for k in (
        await db.execute(
            select(m.KeyMoment)
            .where(m.KeyMoment.session_id.in_(ids))
            .order_by(m.KeyMoment.position)
        )
    ).scalars():
        parts[k.session_id]["keyMoments"].append(
            {
                "id": k.id,
                "t": k.t,
                "type": k.type,
                "title": k.title,
                "description": k.description,
                "turnId": k.turn_id,
            }
        )
    for c in (
        await db.execute(
            select(m.MentorComment)
            .where(m.MentorComment.session_id.in_(ids))
            .order_by(m.MentorComment.position)
        )
    ).scalars():
        parts[c.session_id]["mentorComments"].append(
            {
                "id": c.id,
                "sessionId": c.session_id,
                "keyMomentId": c.key_moment_id,
                "t": c.t,
                "mentorId": c.mentor_id,
                "text": c.text,
                "createdAt": dhaka_iso(c.created_at),
            }
        )
    return [
        PracticeSession.model_validate(
            {
                "id": s.id,
                "title": s.title,
                "topic": s.topic,
                "misconceptionIds": s.misconception_ids,
                "basedOnTestId": s.based_on_test_id,
                "teacherId": s.teacher_id,
                "date": s.date.isoformat(),
                "durationSec": s.duration_sec,
                "mode": s.mode,
                "personaIds": s.persona_ids,
                "transcript": parts[s.id]["transcript"],
                "knowledgeEvents": parts[s.id]["knowledgeEvents"],
                "coachScore": s.coach_score,
                "keyMoments": parts[s.id]["keyMoments"],
                "mentorStatus": s.mentor_status,
                "mentorComments": parts[s.id]["mentorComments"],
                "mentorScore": s.mentor_score,
            }
        )
        for s in rows
    ]


async def share_notes(db: AsyncSession, school_id: str) -> dict[str, str]:
    rows = await db.execute(
        select(m.PracticeSession.id, m.PracticeSession.share_note).where(
            m.PracticeSession.school_id == school_id, m.PracticeSession.share_note.is_not(None)
        )
    )
    return {sid: note for sid, note in rows.all() if note is not None}
