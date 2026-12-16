"""The signed-in person: who they are, their profile and their preferences."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.repositories import account as repo
from app.schemas.account import Account, Preferences, PreferencesPatch, ProfilePatch

STUDENT_DATA = "student-data"
QUALITY_CHECKS = "quality-checks"  # optional: services/quality.py
DELETE_PHOTOS_AFTER_DAYS = 30


async def get(db: AsyncSession, user_id: str) -> Account:
    user = await db.get_one(m.User, user_id)
    member = await repo.membership(db, user_id)
    school = await db.get_one(m.School, member.school_id) if member else None
    consent = await db.get(m.Consent, (school.id, STUDENT_DATA)) if school else None
    quality = await db.get(m.Consent, (school.id, QUALITY_CHECKS)) if school else None
    settings = school.settings if school else {}
    typed = user.signup or {}
    return Account.model_validate(
        {
            "id": user.id,
            "name": user.name,
            "name_bn": user.name_bn,
            "role": member.role if member else typed.get("role", "teacher"),
            "school": school.name if school else typed.get("school", ""),
            "subject": user.subject,
            "years_teaching": user.years_teaching,
            "section_ids": member.section_ids if member else [],
            "mentor_id": member.mentor_id if member else None,
            "designation": user.designation,
            "email": user.email,
            "email_verified": user.email_verified,
            "phone": user.phone,
            "onboarded": member is not None,
            "is_admin": member.is_admin if member else False,
            "is_demo": bool(settings.get("isDemo")),
            "is_platform_admin": await db.get(m.PlatformAdmin, user_id) is not None,
            "preferences": Preferences.model_validate(user.preferences),
            "delete_photos_after_days": settings.get(
                "deletePhotosAfterDays", DELETE_PHOTOS_AFTER_DAYS
            ),
            "consent_signed_by": consent.signed_by if consent else None,
            "quality_consent_signed_by": quality.signed_by if quality else None,
        }
    )


async def update_profile(db: AsyncSession, user_id: str, patch: ProfilePatch) -> Account:
    user = await db.get_one(m.User, user_id)
    for field, value in patch.model_dump(by_alias=False).items():
        setattr(user, field, value)
    await db.commit()
    return await get(db, user_id)


async def update_preferences(db: AsyncSession, user_id: str, patch: PreferencesPatch) -> Account:
    # Locked, so two switches flipped quickly do not overwrite each other.
    user = await db.get_one(m.User, user_id, with_for_update=True)
    user.preferences = {**user.preferences, **patch.model_dump(by_alias=True)}
    await db.commit()
    return await get(db, user_id)
