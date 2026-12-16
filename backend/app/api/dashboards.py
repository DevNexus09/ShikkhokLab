from fastapi import APIRouter, Response

from app.deps import Db, User
from app.schemas.dashboards import PrincipalStats, PrincipalSummary, TeacherDashboard
from app.schemas.envelope import Envelope
from app.services import dashboards

router = APIRouter(tags=["dashboards"])


@router.get("/dashboard/teacher")
async def teacher(db: Db, user: User) -> Envelope[TeacherDashboard]:
    return Envelope(data=await dashboards.teacher_dashboard(db, user))


@router.get("/principal/stats")
async def principal_stats(db: Db, user: User) -> Envelope[PrincipalStats]:
    return Envelope(data=await dashboards.principal_stats(db, user))


@router.get("/principal/summary")
async def principal_summary(db: Db, user: User) -> Envelope[PrincipalSummary]:
    return Envelope(data=await dashboards.principal_summary(db, user))


@router.post(
    "/principal/reports",
    response_class=Response,
    responses={200: {"content": {"text/csv": {}}, "description": "The figures as a CSV file"}},
)
async def principal_report(db: Db, user: User) -> Response:
    return Response(
        (await dashboards.principal_report(db, user)).encode("utf-8-sig"),  # so Excel reads Bangla
        media_type="text/csv",
        headers={
            "content-disposition": 'attachment; filename="shikkhok-lab-school-report.csv"',
            "cache-control": "no-store",
        },
    )
