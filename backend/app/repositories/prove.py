from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.check import DiagnosticQuestion
from app.schemas.prove import ReCheck, ReteachPack


def to_recheck(r: m.ReCheck) -> ReCheck:
    return ReCheck.model_validate(
        {
            "id": r.id,
            "testId": r.test_id,
            "sheetsId": r.sheets_id,
            "date": r.date.isoformat(),
            "status": r.status,
            "questions": r.questions,
            "studentsChecked": r.students_checked,
            "averageScoreBefore": r.average_score_before,
            "averageScoreAfter": r.average_score_after,
            "results": r.results,
        }
    )


async def rechecks(db: AsyncSession, school_id: str) -> list[ReCheck]:
    rows = await db.execute(
        select(m.ReCheck).where(m.ReCheck.school_id == school_id).order_by(m.ReCheck.date)
    )
    return [to_recheck(r) for r in rows.scalars()]


async def recheck_row(db: AsyncSession, school_id: str, test_id: str) -> m.ReCheck | None:
    query = select(m.ReCheck).where(m.ReCheck.school_id == school_id, m.ReCheck.test_id == test_id)
    return (await db.execute(query)).scalar_one_or_none()


async def template(db: AsyncSession, topic: str, kind: str) -> list[DiagnosticQuestion]:
    """The printed questions for a topic. kind: check | recheck."""
    row = await db.get(m.SheetTemplate, (topic, kind))
    return [DiagnosticQuestion.model_validate(q) for q in row.questions] if row else []


async def pack_row(
    db: AsyncSession, school_id: str, test_id: str, *, lock: bool = False
) -> m.ReteachPack | None:
    query = select(m.ReteachPack).where(
        m.ReteachPack.school_id == school_id, m.ReteachPack.test_id == test_id
    )
    if lock:
        query = query.with_for_update().execution_options(populate_existing=True)
    return (await db.execute(query)).scalar_one_or_none()


def to_pack(p: m.ReteachPack) -> ReteachPack:
    return ReteachPack.model_validate(
        {
            "id": p.id,
            "testId": p.test_id,
            "title": p.title,
            "createdAt": p.pack_date.isoformat(),
            "groups": p.groups,
            "lessonPlan": p.lesson_plan,
            "worksheets": p.worksheets,
        }
    )


async def reteach_pack(db: AsyncSession, school_id: str, test_id: str) -> ReteachPack | None:
    """None until the pack is written."""
    p = await pack_row(db, school_id, test_id)
    return to_pack(p) if p and p.status == "ready" else None
