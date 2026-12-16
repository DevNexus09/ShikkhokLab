"""Copies of the demo teacher's work for other owners, so ownership rules can be tested."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.db.base import Base
from app.db.seed import DEMO_SCHOOL_ID

SECTION, TEST, SESSION = "7A", "t-7a-fractions", "ps-04"
OTHER_SCHOOL = "school-other"


def _copy[Row: Base](row: Row, **changes: object) -> Row:
    values = {c.key: getattr(row, c.key) for c in type(row).__table__.c}
    return type(row)(**{**values, **changes})


async def _owner(db: AsyncSession, key: str, school_id: str, mentor_id: str | None) -> str:
    """A second teacher, in the demo school or another one."""
    user = m.User(id=f"tch-tanzila-{key}", name=key, name_bn=key, subject="Maths", years_teaching=1)
    db.add(user)
    await db.flush()
    db.add(
        m.Membership(
            user_id=user.id, school_id=school_id, role="teacher", mentor_id=mentor_id, position=99
        )
    )
    return user.id


async def _give_work(db: AsyncSession, key: str, school_id: str, owner: str) -> None:
    """A class, a test with one answer, a re-check, a pack and a shared session."""

    async def copy_one(model: type[Base], source: str, **changes: object) -> None:
        row = (await db.execute(select(model).where(model.id == source))).scalar_one()  # type: ignore[attr-defined]
        db.add(_copy(row, id=f"{source}-{key}", school_id=school_id, **changes))
        await db.flush()

    test = f"{TEST}-{key}"
    await copy_one(m.Section, SECTION, teacher_id=owner)
    await copy_one(m.Diagnostic, TEST, section_id=f"{SECTION}-{key}")
    student = m.Student(
        id=f"st-{key}", school_id=school_id, section_id=f"{SECTION}-{key}", roll=1, name="Zed"
    )
    db.add(student)
    await db.flush()
    for q in (
        await db.execute(select(m.Question).where(m.Question.diagnostic_id == TEST))
    ).scalars():
        db.add(_copy(q, diagnostic_id=test))
        db.add(
            m.StudentAnswer(
                diagnostic_id=test,
                student_id=student.id,
                question_number=q.number,
                answer=q.correct_answer,
                correct=True,
                confidence="high",
            )
        )
    db.add(m.AnswerSheet(id=f"as-{key}", school_id=school_id, diagnostic_id=test))
    recheck = (await db.execute(select(m.ReCheck).where(m.ReCheck.test_id == TEST))).scalar_one()
    db.add(_copy(recheck, id=f"rc-{key}", school_id=school_id, test_id=test, results=[]))
    pack = (
        await db.execute(select(m.ReteachPack).where(m.ReteachPack.test_id == TEST))
    ).scalar_one()
    db.add(_copy(pack, id=f"rp-{key}", school_id=school_id, test_id=test))
    await copy_one(m.PracticeSession, SESSION, teacher_id=owner, based_on_test_id=test)


async def add_other_teachers(db: AsyncSession) -> None:
    """tanzila = the demo new teacher; same = another teacher; other = a teacher elsewhere."""
    db.add(m.School(id=OTHER_SCHOOL, name="Another School", settings={}))
    await db.flush()
    await _give_work(db, "tanzila", DEMO_SCHOOL_ID, "tch-tanzila")
    same = await _owner(db, "same", DEMO_SCHOOL_ID, None)
    await _give_work(db, "same", DEMO_SCHOOL_ID, same)
    other = await _owner(db, "other", OTHER_SCHOOL, None)
    await _give_work(db, "other", OTHER_SCHOOL, other)
    invites = (("", DEMO_SCHOOL_ID), ("-same", DEMO_SCHOOL_ID), ("-other", OTHER_SCHOOL))
    db.add_all(
        m.Invite(
            id=f"inv{key}",
            school_id=school_id,
            phone=f"+88018{key}",
            role="teacher",
            expires_at=datetime.now(UTC) + timedelta(days=1),
        )
        for key, school_id in invites
    )
    db.add(m.AnswerSheet(id="as-own", school_id=DEMO_SCHOOL_ID, diagnostic_id=TEST))
    db.add(m.Consent(school_id=OTHER_SCHOOL, kind="student-data", signed_by="Head teacher"))
    await db.commit()
