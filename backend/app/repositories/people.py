from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.school import ClassSection, Student, Teacher


async def school(db: AsyncSession, school_id: str) -> m.School:
    return (await db.execute(select(m.School).where(m.School.id == school_id))).scalar_one()


async def teachers(db: AsyncSession, school_id: str) -> list[Teacher]:
    rows = await db.execute(
        select(m.User, m.Membership, m.School.name)
        .join(m.Membership, m.Membership.user_id == m.User.id)
        .join(m.School, m.School.id == m.Membership.school_id)
        .where(m.Membership.school_id == school_id)
        .order_by(m.Membership.position, m.User.id)
    )
    return [
        Teacher(
            id=user.id,
            name=user.name,
            name_bn=user.name_bn,
            role=member.role,  # validated by Pydantic (and the role constraint)
            school=school_name,
            subject=user.subject,
            years_teaching=user.years_teaching,
            section_ids=member.section_ids,
            mentor_id=member.mentor_id,
            designation=user.designation,
        )
        for user, member, school_name in rows.all()
    ]


async def sections(db: AsyncSession, school_id: str) -> dict[str, ClassSection]:
    """Every section with its students in roll order, keyed by id (in id order)."""
    school_name = (await school(db, school_id)).name
    section_rows = (
        await db.execute(
            select(m.Section).where(m.Section.school_id == school_id).order_by(m.Section.id)
        )
    ).scalars()
    student_rows = (
        await db.execute(
            select(m.Student)
            .where(m.Student.school_id == school_id)
            .order_by(m.Student.section_id, m.Student.roll)
        )
    ).scalars()
    roster: dict[str, list[Student]] = {}
    for st in student_rows:
        roster.setdefault(st.section_id, []).append(
            Student(id=st.id, roll=st.roll, name=st.name, section_id=st.section_id)
        )
    return {
        s.id: ClassSection(
            id=s.id,
            class_level=s.class_level,
            section=s.section,
            name=s.name,
            school=school_name,
            teacher_id=s.teacher_id,
            students=roster.get(s.id, []),
        )
        for s in section_rows
    }
