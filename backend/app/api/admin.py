from fastapi import APIRouter, Response

from app.api.reading import Files, Queue
from app.deps import Admin, AppSettings, Db, Staff
from app.schemas.admin import (
    AdminSchool,
    AdminUser,
    JobsOverview,
    PilotSchool,
    SchoolPatch,
    SpendRow,
    StaffCode,
)
from app.schemas.envelope import Envelope, Ok
from app.schemas.feedback import FeedbackPatch, FeedbackReport
from app.services import admin, feedback, pilot, staff

router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/unlock")
async def unlock(body: StaffCode, db: Db, me: Staff, settings: AppSettings) -> Envelope[Ok]:
    await staff.unlock(db, settings, me, body.code)
    return Envelope(data=Ok())


@router.get("/schools")
async def schools(db: Db, me: Admin) -> Envelope[list[AdminSchool]]:
    return Envelope(data=await admin.schools(db))


@router.patch("/schools/{admin_school_id}")
async def update_school(
    admin_school_id: str, body: SchoolPatch, db: Db, me: Admin
) -> Envelope[AdminSchool]:
    return Envelope(data=await admin.update_school(db, me, admin_school_id, body))


@router.get("/schools/{admin_school_id}/users")
async def users(admin_school_id: str, db: Db, me: Admin) -> Envelope[list[AdminUser]]:
    return Envelope(data=await admin.users(db, me, admin_school_id))


@router.get("/jobs")
async def jobs(db: Db, me: Admin) -> Envelope[JobsOverview]:
    return Envelope(data=await admin.jobs_overview(db))


@router.post("/jobs/{job_id}/retry")
async def retry(job_id: int, db: Db, me: Admin, queue: Queue) -> Envelope[JobsOverview]:
    return Envelope(data=await admin.retry(db, me, queue, job_id))


@router.get("/spend")
async def spend(db: Db, me: Admin) -> Envelope[list[SpendRow]]:
    """The last 30 days, per day, school and feature."""
    return Envelope(data=await admin.spend(db))


@router.get("/pilot")
async def pilot_schools(db: Db, me: Admin) -> Envelope[list[PilotSchool]]:
    return Envelope(data=await pilot.schools(db))


@router.get("/feedback")
async def reports(db: Db, me: Admin) -> Envelope[list[FeedbackReport]]:
    return Envelope(data=await feedback.reports(db))


@router.patch("/feedback/{report_id}")
async def set_status(
    report_id: str, body: FeedbackPatch, db: Db, me: Admin
) -> Envelope[FeedbackReport]:
    return Envelope(data=await feedback.set_status(db, report_id, body))


@router.get(
    "/feedback/{report_id}/screenshot",
    response_class=Response,
    responses={200: {"content": {"image/jpeg": {}}, "description": "The screenshot"}},
)
async def screenshot(report_id: str, db: Db, me: Admin, storage: Files) -> Response:
    image = await feedback.screenshot(db, me, storage, report_id)
    return Response(image, media_type="image/jpeg", headers={"cache-control": "private, no-store"})
