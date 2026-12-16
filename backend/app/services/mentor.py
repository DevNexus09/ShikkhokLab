"""Mentors: the sessions their teachers shared, and the reviews they write."""

from datetime import UTC, datetime

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import require
from app.db import models as m
from app.deps import CurrentUser
from app.domain import practise as domain
from app.pipeline.process import Deps
from app.repositories import content, people
from app.repositories import practise as repo
from app.schemas.practise import MentorAgreement, MentorInboxItem, MentorReviewRequest
from app.services import practise
from app.services.notifications import tell


async def inbox(db: AsyncSession, user: CurrentUser) -> list[MentorInboxItem]:
    require(user, "reviews.manage")
    return domain.mentor_inbox(
        await practise.own_sessions(db, user),
        await people.teachers(db, user.school_id),
        await repo.share_notes(db, user.school_id),
    )


async def agreement(db: AsyncSession, user: CurrentUser) -> MentorAgreement:
    """How often the mentor left the coach's marks as they were."""
    require(user, "reviews.manage")
    stored = await content.snapshot(db, user.school_id, "mentorAgreement", None)
    if stored is not None:
        return MentorAgreement.model_validate(stored)
    return domain.mentor_agreement(await practise.own_sessions(db, user))


async def submit_review(
    db: AsyncSession, user: CurrentUser, deps: Deps, session_id: str, review: MentorReviewRequest
) -> None:
    """Saves the mentor's scores and one pinned comment per transcript time; marks it reviewed."""
    require(user, "reviews.manage")
    current = await practise.session(
        db, user, session_id
    )  # 404 unless one of their teachers shared it
    row = await db.get_one(m.PracticeSession, session_id)
    # Comments not tied to a moment are kept; pinned ones are replaced by this review's pins.
    await db.execute(
        delete(m.MentorComment).where(
            m.MentorComment.session_id == session_id, m.MentorComment.t.is_not(None)
        )
    )
    last_kept = await db.scalar(
        select(func.max(m.MentorComment.position)).where(m.MentorComment.session_id == session_id)
    )
    first_new = 0 if last_kept is None else last_kept + 1  # new pins come after kept comments
    moments = {k.t: k.id for k in current.key_moments}
    now = datetime.now(UTC)
    db.add_all(
        m.MentorComment(
            id=f"mc-{session_id}-{pin.t}",
            session_id=session_id,
            position=first_new + i,
            key_moment_id=moments.get(pin.t),
            t=pin.t,
            mentor_id=user.id,
            text=pin.text,
            created_at=now,
        )
        for i, pin in enumerate(review.pins)
    )
    adjustments = [
        {"key": item.key, "score": review.scores[item.key], "reason": ""}
        for item in current.coach_score.items
        if review.scores.get(item.key, item.score) != item.score
    ]
    row.mentor_status = "reviewed"
    row.mentor_score = {
        "sessionId": session_id,
        "mentorId": user.id,
        "agreesWithCoach": not adjustments,
        "adjustments": adjustments,
        "overallNote": (row.mentor_score or {}).get("overallNote", ""),
    }
    await db.commit()
    mentor = await db.get_one(m.User, user.id)
    await db.commit()
    await tell(
        deps,
        user.school_id,
        row.teacher_id,
        f"{mentor.name} reviewed your practice session",
        f"/app/practise/feedback/{session_id}",
        only_if="notify_mentor",
    )
