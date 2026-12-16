"""Problems and ideas sent from inside the app, and our staff's list of them."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import require
from app.db import models as m
from app.deps import CurrentUser, SignedIn, not_found
from app.ratelimit import limit
from app.repositories import audit
from app.schemas.feedback import FeedbackPatch, FeedbackReport, FeedbackSent, NewFeedback
from app.storage import MissingFile, Storage, feedback_folder

REPORTS_PER_DAY, DAY = 20, 24 * 3600
# shortcut: the console shows the newest 200, page through them when a pilot week has more.
SHOWN = 200


async def send(
    db: AsyncSession, user: CurrentUser, storage: Storage, new: NewFeedback
) -> FeedbackSent:
    """The note is safe at once; the screenshot follows, straight to private storage."""
    require(user, "feedback.send")
    await limit(db, "feedback", user.id, REPORTS_PER_DAY, DAY)
    report_id = security.new_id("fb")
    key = f"{feedback_folder(user.school_id)}{report_id}.jpg" if new.screenshot_size else None
    db.add(
        m.FeedbackReport(
            id=report_id,
            school_id=user.school_id,
            user_id=user.id,
            page=new.page,
            version=new.version,
            note=new.note,
            screenshot_key=key,
        )
    )
    await db.commit()
    url = storage.upload_url(key, "image/jpeg", new.screenshot_size or 0) if key else None
    return FeedbackSent(id=report_id, upload_url=url)


async def reports(db: AsyncSession, only: str | None = None) -> list[FeedbackReport]:
    query = (
        select(m.FeedbackReport, m.School.name, m.User.name, m.Membership.role)
        .join(m.School, m.School.id == m.FeedbackReport.school_id)
        .join(m.User, m.User.id == m.FeedbackReport.user_id)
        .outerjoin(  # someone may have left the school since
            m.Membership,
            (m.Membership.user_id == m.FeedbackReport.user_id)
            & (m.Membership.school_id == m.FeedbackReport.school_id),
        )
        .order_by(m.FeedbackReport.created_at.desc())
        .limit(SHOWN)
    )
    if only:
        query = query.where(m.FeedbackReport.id == only)
    return [
        FeedbackReport.model_validate(
            {
                "id": r.id,
                "school": school,
                "user": user,
                "role": role,
                "page": r.page,
                "version": r.version,
                "note": r.note,
                "has_screenshot": r.screenshot_key is not None,
                "status": r.status,
                "created_at": r.created_at,
            }
        )
        for r, school, user, role in (await db.execute(query)).all()
    ]


async def set_status(db: AsyncSession, report_id: str, patch: FeedbackPatch) -> FeedbackReport:
    report = await db.get(m.FeedbackReport, report_id)
    if report is None:
        raise not_found("Report", report_id)
    report.status = patch.status
    await db.commit()
    return (await reports(db, report_id))[0]


async def screenshot(db: AsyncSession, me: SignedIn, storage: Storage, report_id: str) -> bytes:
    """May show a student's name, so every look is written to the audit log."""
    report = await db.get(m.FeedbackReport, report_id)
    missing = not_found("Screenshot", report_id)
    if report is None or report.screenshot_key is None:
        raise missing
    try:
        image = await storage.get(report.screenshot_key)
    except MissingFile as exc:  # the upload was cut off
        raise missing from exc
    await audit.record(
        db, report.school_id, me.user_id, me.ip, "platform-read", "screenshot", report_id
    )
    return image
