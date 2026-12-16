"""Answers kept to check how well the app reads, for schools that agreed to it separately.

Only the picture of one answer box and what its teacher said it says: no student, class or roll
number. Withdrawing the consent deletes all of a school's; otherwise each goes after a year.
"""

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import require
from app.db import models as m
from app.deps import CurrentUser
from app.errors import AppError
from app.schemas.account import Account, QualityConsentRequest
from app.schemas.check import DiagnosticQuestion
from app.services import account, audit
from app.storage import MissingFile, Storage, quality_folder

logger = logging.getLogger(__name__)

KEEP = timedelta(days=365)


def picture_key(school_id: str, answer_id: str) -> str:
    return f"{quality_folder(school_id)}{answer_id}.png"


async def agree(db: AsyncSession, user: CurrentUser, consent: QualityConsentRequest) -> Account:
    require(user, "school.manage")
    if await db.get(m.Consent, (user.school_id, account.STUDENT_DATA)) is None:
        raise AppError(
            409,
            "consent_required",
            "Record your school's signed consent form first.",
        )
    await db.merge(
        m.Consent(
            school_id=user.school_id,
            kind=account.QUALITY_CHECKS,
            signed_by=consent.signed_by,
            recorded_by=user.id,
        )
    )
    await audit.record(db, user, "create", "quality-consent", user.school_id)
    return await account.get(db, user.id)


async def withdraw(db: AsyncSession, user: CurrentUser, storage: Storage) -> Account:
    """Safe to ask again. Waits for an answer being kept right now, then deletes that one too."""
    require(user, "school.manage")
    await db.execute(
        delete(m.Consent).where(
            m.Consent.school_id == user.school_id, m.Consent.kind == account.QUALITY_CHECKS
        )
    )
    await db.execute(delete(m.LabelledAnswer).where(m.LabelledAnswer.school_id == user.school_id))
    await audit.record(db, user, "delete", "quality-consent", user.school_id)
    # If this fails, daily() tries again: the school has no consent any more.
    await storage.delete_folder(quality_folder(user.school_id))
    return await account.get(db, user.id)


async def keep(
    db: AsyncSession,
    storage: Storage,
    school_id: str,
    doubt: m.LowConfidenceRead,
    question: DiagnosticQuestion,
    answer: str,
) -> None:
    """Called when a teacher settles an unclear answer, before that is committed."""
    consent = await db.get(
        m.Consent, (school_id, account.QUALITY_CHECKS), with_for_update={"read": True}
    )
    if consent is None or doubt.crop_key is None:
        return
    # The same answer settled twice keeps one copy, with the last label. The test's id is random,
    # so this cannot be turned back into a student without our database.
    answer_id = security.digest(f"{doubt.diagnostic_id}|{doubt.student_id}|{doubt.question_number}")
    try:
        picture = await storage.get(doubt.crop_key)
        await storage.put(picture_key(school_id, answer_id), picture, "image/png")
    except MissingFile:
        return
    except Exception:  # the teacher's correction matters more than our copy
        logger.exception("an answer box was not kept for quality checks")
        return
    await db.merge(
        m.LabelledAnswer(
            id=answer_id,
            school_id=school_id,
            question=question.model_dump(by_alias=True),
            answer=answer,
        )
    )


async def clean_up(db: AsyncSession, storage: Storage) -> None:
    """Nightly: copies older than a year, and whatever a failed withdrawal left behind."""
    old = await db.execute(
        select(m.LabelledAnswer).where(m.LabelledAnswer.created_at <= datetime.now(UTC) - KEEP)
    )
    for answer in list(old.scalars()):
        await storage.delete(picture_key(answer.school_id, answer.id))
        await db.delete(answer)
        await db.commit()
    agreed = select(m.Consent.school_id).where(m.Consent.kind == account.QUALITY_CHECKS)
    others = await db.execute(select(m.School.id).where(m.School.id.not_in(agreed)))
    for school_id in list(others.scalars()):
        await storage.delete_folder(quality_folder(school_id))
