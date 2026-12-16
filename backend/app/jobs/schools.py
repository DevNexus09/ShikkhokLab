"""For whoever runs the service: closing a school, and who may open the admin console. There is
deliberately no web page for these.

uv run python -m app.jobs.schools delete SCHOOL_ID    sign everyone out and hide it now
uv run python -m app.jobs.schools restore SCHOOL_ID   undo, within 30 days
uv run python -m app.jobs.schools add-admin USER_ID      let a person open the admin console
uv run python -m app.jobs.schools remove-admin USER_ID
uv run python -m app.jobs.schools daily               erase old data, refresh figures (nightly)
"""

import argparse
import asyncio
import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, exists, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import models as m
from app.db import views
from app.db.session import Database
from app.idempotency import KEEP
from app.logging import configure_logging
from app.services import quality, staff
from app.services.account import DELETE_PHOTOS_AFTER_DAYS
from app.storage import (
    MissingFile,
    Storage,
    crop_key,
    feedback_folder,
    photo_folder,
    quality_folder,
    storage_for,
)

logger = logging.getLogger(__name__)

ERASE_AFTER = timedelta(days=30)
UPLOAD_UNFINISHED_AFTER = timedelta(days=1)
RATE_LIMIT_IDLE = timedelta(days=1)
KEEP_SCREENSHOTS = timedelta(days=30)  # they can show a student's name


async def close_school(db: AsyncSession, school_id: str) -> None:
    school = await db.get_one(m.School, school_id)
    school.deleted_at = school.deleted_at or datetime.now(UTC)
    members = select(m.Membership.user_id).where(m.Membership.school_id == school_id)
    await db.execute(delete(m.AuthSession).where(m.AuthSession.user_id.in_(members)))
    await db.commit()


async def restore_school(db: AsyncSession, school_id: str) -> None:
    school = await db.get_one(m.School, school_id)
    school.deleted_at = None
    await db.commit()


async def set_admin(db: AsyncSession, user_id: str, *, allowed: bool) -> None:
    """USER_ID is in the sign-in log line ("signed in user ..."), or in the users table."""
    if allowed:
        await db.get_one(m.User, user_id)
        if await db.get(m.PlatformAdmin, user_id) is None:
            db.add(m.PlatformAdmin(user_id=user_id))
    else:
        await db.execute(delete(m.PlatformAdmin).where(m.PlatformAdmin.user_id == user_id))
    await db.commit()


async def _erase(db: AsyncSession, storage: Storage, school_id: str) -> None:
    """The school, all its data, and accounts that belonged to no other school."""
    await storage.delete_folder(f"{school_id}/")
    for folder in (photo_folder, feedback_folder, quality_folder):
        await storage.delete_folder(folder(school_id))
    query = select(m.Membership.user_id).where(m.Membership.school_id == school_id)
    members = list((await db.execute(query)).scalars())
    # These point at each other, so they go first, in this order; the rest cascades from the
    # school. The audit log stays: it has ids but no names.
    for table in (m.PracticeSession, m.ReCheck, m.ReteachPack, m.Diagnostic):
        await db.execute(delete(table).where(table.school_id == school_id))
    await db.execute(delete(m.School).where(m.School.id == school_id))
    still_member = exists().where(m.Membership.user_id == m.User.id)
    await db.execute(delete(m.User).where(m.User.id.in_(members), ~still_member))
    await db.commit()


async def purge_photos(db: AsyncSession, storage: Storage) -> None:
    """Deletes answer-sheet photos, and the cut-out boxes, after the days each school chose.
    The answers read from them stay. One school's trouble does not stop the others."""
    for school_id, settings in (await db.execute(select(m.School.id, m.School.settings))).all():
        days = settings.get("deletePhotosAfterDays", DELETE_PHOTOS_AFTER_DAYS)
        try:
            await _purge_school(db, storage, school_id, datetime.now(UTC) - timedelta(days=days))
        except Exception:  # logged with its cause; tried again tomorrow
            logger.exception("photos of school %s were not all deleted", school_id)
            await db.rollback()


async def _purge_school(
    db: AsyncSession, storage: Storage, school_id: str, before: datetime
) -> None:
    unfinished = datetime.now(UTC) - UPLOAD_UNFINISHED_AFTER
    sheets = await db.execute(
        select(m.AnswerSheet).where(
            m.AnswerSheet.school_id == school_id,
            (m.AnswerSheet.created_at <= before)
            | ((m.AnswerSheet.status == "waiting") & (m.AnswerSheet.created_at <= unfinished)),
            m.AnswerSheet.object_key.is_not(None),
        )
    )
    for sheet in list(sheets.scalars()):
        assert sheet.object_key
        if sheet.created_at > before and await _exists(storage, sheet.object_key):
            continue  # uploaded but not read yet: the teacher may still want it
        await storage.delete(sheet.object_key)
        if sheet.status == "read" and sheet.student_id:
            await _purge_crops(db, storage, sheet, sheet.student_id)
            sheet.object_key = None
        else:  # nothing can be read from it any more
            await db.delete(sheet)
        await db.commit()


async def _exists(storage: Storage, key: str) -> bool:
    try:
        await storage.get(key)
    except MissingFile:
        return False
    return True


async def _purge_crops(
    db: AsyncSession, storage: Storage, sheet: m.AnswerSheet, student_id: str
) -> None:
    """Every box's picture, whether or not a row still points at it."""
    numbers = await db.execute(
        select(m.Question.number).where(m.Question.diagnostic_id == sheet.diagnostic_id)
    )
    for number in numbers.scalars():
        await storage.delete(crop_key(sheet.school_id, sheet.diagnostic_id, student_id, number))
    await db.execute(
        update(m.LowConfidenceRead)
        .where(
            m.LowConfidenceRead.diagnostic_id == sheet.diagnostic_id,
            m.LowConfidenceRead.student_id == student_id,
        )
        .values(crop_key=None)
    )


async def _purge_screenshots(db: AsyncSession, storage: Storage, before: datetime) -> None:
    reports = await db.execute(
        select(m.FeedbackReport).where(
            m.FeedbackReport.created_at <= before, m.FeedbackReport.screenshot_key.is_not(None)
        )
    )
    for report in list(reports.scalars()):
        assert report.screenshot_key
        await storage.delete(report.screenshot_key)
        report.screenshot_key = None
        await db.commit()


async def daily(db: AsyncSession, storage: Storage) -> None:
    await purge_photos(db, storage)
    now = datetime.now(UTC)
    await _purge_screenshots(db, storage, now - KEEP_SCREENSHOTS)
    await quality.clean_up(db, storage)
    query = select(m.School.id).where(m.School.deleted_at <= now - ERASE_AFTER)
    for school_id in list((await db.execute(query)).scalars()):
        await _erase(db, storage, school_id)
        logger.info("erased school %s", school_id)
    for table in (m.AuthSession, m.OtpCode, m.PasswordReset, m.Invite):
        await db.execute(delete(table).where(table.expires_at <= now))
    await db.execute(delete(m.IdempotencyKey).where(m.IdempotencyKey.created_at <= now - KEEP))
    await db.execute(delete(m.RateLimit).where(m.RateLimit.updated_at <= now - RATE_LIMIT_IDLE))
    await views.refresh(db)
    await db.commit()


async def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "command", choices=["delete", "restore", "add-admin", "remove-admin", "daily"]
    )
    parser.add_argument("id", nargs="?")
    args = parser.parse_args()
    if args.command != "daily" and not args.id:
        parser.error("an id is required")
    configure_logging()
    database = Database(get_settings().database_url)
    async with database.sessions() as db:
        if args.command == "daily":
            await daily(db, storage_for(get_settings()))
        elif args.command == "delete":
            await close_school(db, args.id)
        elif args.command == "restore":
            await restore_school(db, args.id)
        else:
            await set_admin(db, args.id, allowed=args.command == "add-admin")
            if args.command == "add-admin":
                print(  # CLI output, shown once: whoever has this can make the codes
                    "Add this to an authenticator app, then clear the screen:\n"
                    + staff.enrol_address(get_settings(), args.id)
                )
    await database.dispose()


if __name__ == "__main__":
    asyncio.run(main())
