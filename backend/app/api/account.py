from fastapi import APIRouter, Response

from app.api.reading import Files
from app.deps import Db, Me, User
from app.schemas.account import (
    Account,
    ConsentRequest,
    ImportRequest,
    ImportResult,
    NewSection,
    OnboardingRequest,
    PreferencesPatch,
    ProfilePatch,
    QualityConsentRequest,
    SchoolSettingsPatch,
)
from app.schemas.envelope import Envelope
from app.schemas.reading import ConsentDocument, ConsentUpload
from app.schemas.school import ClassSection
from app.services import account, export, quality, school

router = APIRouter(tags=["account"])


@router.post("/onboarding")
async def onboarding(body: OnboardingRequest, db: Db, me: Me) -> Envelope[Account]:
    return Envelope(data=await school.onboard(db, me, body))


@router.patch("/me")
async def update_profile(body: ProfilePatch, db: Db, me: Me) -> Envelope[Account]:
    return Envelope(data=await account.update_profile(db, me.user_id, body))


@router.patch("/me/preferences")
async def update_preferences(body: PreferencesPatch, db: Db, me: Me) -> Envelope[Account]:
    return Envelope(data=await account.update_preferences(db, me.user_id, body))


@router.post(
    "/me/export",
    response_class=Response,
    responses={200: {"content": {"application/zip": {}}, "description": "A zip of JSON files"}},
)
async def export_my_data(db: Db, user: User) -> Response:
    return Response(
        await export.my_data(db, user),
        media_type="application/zip",
        headers={
            "content-disposition": 'attachment; filename="shikkhok-lab-data.zip"',
            "cache-control": "no-store",
        },
    )


@router.patch("/school/settings")
async def update_school(body: SchoolSettingsPatch, db: Db, user: User) -> Envelope[Account]:
    return Envelope(data=await school.update_settings(db, user, body))


@router.post("/school/consent")
async def record_consent(
    body: ConsentRequest, db: Db, user: User, storage: Files
) -> Envelope[Account]:
    return Envelope(data=await school.record_consent(db, user, storage, body))


@router.post("/school/consent/document")
async def consent_upload(
    body: ConsentDocument, user: User, storage: Files
) -> Envelope[ConsentUpload]:
    return Envelope(data=await school.consent_upload(user, storage, body))


@router.post("/school/quality-consent")
async def agree_to_quality_checks(
    body: QualityConsentRequest, db: Db, user: User
) -> Envelope[Account]:
    return Envelope(data=await quality.agree(db, user, body))


@router.delete("/school/quality-consent")
async def withdraw_from_quality_checks(db: Db, user: User, storage: Files) -> Envelope[Account]:
    return Envelope(data=await quality.withdraw(db, user, storage))


@router.post("/sections")
async def add_section(body: NewSection, db: Db, user: User) -> Envelope[ClassSection]:
    return Envelope(data=await school.add_section(db, user, body))


@router.post("/sections/{section_id}/students:import")
async def import_students(
    section_id: str, body: ImportRequest, db: Db, user: User
) -> Envelope[ImportResult]:
    return Envelope(data=await school.import_students(db, user, section_id, body))
