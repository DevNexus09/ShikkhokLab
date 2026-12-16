"""Marks a finished lesson. Runs in the worker."""

import logging

from sqlalchemy import delete, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.coach import Lesson
from app.db import models as m
from app.domain import rubric
from app.domain.classroom_engine import SimState
from app.pipeline.process import Deps
from app.repositories import ai_calls, bank
from app.repositories.practise import turns_and_events
from app.schemas.account import Preferences

logger = logging.getLogger(__name__)


async def lesson_of(db: AsyncSession, row: m.PracticeSession) -> Lesson:
    """What the coach is given about a lesson that was taught."""
    assert row.live
    turns, events = await turns_and_events(db, row.school_id, row.id)
    entries = await bank.misconceptions(db, row.school_id)
    held = SimState.model_validate(row.live["sim"]).students
    return Lesson(
        title=row.title,
        duration_sec=row.duration_sec,
        held={p: entries[s.misconception_id] for p, s in held.items() if s.misconception_id},
        turns=turns,
        events=events,
    )


async def score_session(deps: Deps, session_id: str) -> None:
    """Safe to run again: a lesson that is marked is left alone."""
    async with deps.database.sessions() as db:
        row = await db.get(m.PracticeSession, session_id)
        if row is None or row.coach_status != "pending" or row.live is None:
            return
        lesson = await lesson_of(db, row)
    turns = lesson.turns
    coach = deps.coach(ai_calls.recorder(deps.database, row.school_id, row.teacher_id))
    marks = await coach.mark(lesson)
    if wrong := rubric.wrong_quotes(marks.items, turns):
        logger.info("lesson %s: %d quotes were not said; asking again", session_id, len(wrong))
        marks = await coach.mark(lesson, wrong)
    score = rubric.final_score(marks, turns)
    moments = rubric.linked_moments(session_id, marks, turns)

    async with deps.database.sessions() as db:
        await db.execute(delete(m.KeyMoment).where(m.KeyMoment.session_id == session_id))
        db.add_all(
            m.KeyMoment(session_id=session_id, position=i, **dict(k)) for i, k in enumerate(moments)
        )
        await db.execute(
            update(m.PracticeSession)
            .where(m.PracticeSession.id == session_id)
            .values(coach_status="ready", coach_score=score.model_dump(by_alias=True))
        )
        await _share_if_asked(db, row.school_id, row.teacher_id, session_id)
        await db.commit()


async def _share_if_asked(
    db: AsyncSession, school_id: str, teacher_id: str, session_id: str
) -> None:
    """The teacher turned on sharing every lesson, and has a mentor to share with."""
    teacher = await db.get_one(m.User, teacher_id)
    member = await db.get(m.Membership, (teacher_id, school_id))
    if Preferences.model_validate(teacher.preferences).auto_share and member and member.mentor_id:
        await db.execute(
            update(m.PracticeSession)
            .where(
                m.PracticeSession.id == session_id,
                m.PracticeSession.mentor_status == "not-shared",
            )
            .values(mentor_status="pending", share_note="")
        )


async def mark_failed(deps: Deps, session_id: str) -> None:
    """The job gave up. The transcript is kept, so the teacher can ask again."""
    async with deps.database.sessions() as db:
        await db.execute(
            update(m.PracticeSession)
            .where(m.PracticeSession.id == session_id, m.PracticeSession.coach_status == "pending")
            .values(coach_status="failed")
        )
        await db.commit()
