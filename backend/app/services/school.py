"""Setting up and running a school: onboarding, classes, class lists, consent and settings."""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import require
from app.db import models as m
from app.deps import CurrentUser, SignedIn, not_found
from app.domain import students_csv
from app.errors import AppError
from app.repositories import account as account_repo
from app.repositories import people
from app.schemas.account import (
    Account,
    ConsentRequest,
    ImportRequest,
    ImportResult,
    NewSection,
    OnboardingRequest,
    SchoolSettingsPatch,
)
from app.schemas.reading import ConsentDocument, ConsentUpload
from app.schemas.school import ClassSection
from app.services import account, audit
from app.storage import Storage

NEW_TEACHER_TARGET_SESSIONS = 8


def _section(school_id: str, teacher_id: str, new: NewSection) -> tuple[m.Section, list[m.Student]]:
    """A class with one row per roll number, named "Roll 7" until a class list is imported."""
    section = m.Section(
        id=security.new_id("sec"),
        school_id=school_id,
        class_level=new.class_level,
        section=new.section,
        name=f"Class {new.class_level} · Section {new.section}",
        teacher_id=teacher_id,
    )
    students = [_student(section, roll, f"Roll {roll}") for roll in range(1, new.students + 1)]
    return section, students


def _student(section: m.Section, roll: int, name: str) -> m.Student:
    return m.Student(
        id=security.new_id("st"),
        school_id=section.school_id,
        section_id=section.id,
        roll=roll,
        name=name,
    )


async def onboard(db: AsyncSession, me: SignedIn, draft: OnboardingRequest) -> Account:
    """Creates a new school with the caller as its admin. Doing it again changes nothing.
    It never joins an existing school by name: that would open its student data to anyone."""
    user = await db.get_one(m.User, me.user_id, with_for_update=True)
    if await account_repo.membership(db, user.id) is not None:
        await db.commit()
        return await account.get(db, user.id)
    school = m.School(
        id=security.new_id("sch"),
        name=draft.school,
        settings={
            "newTeacherTargetSessions": NEW_TEACHER_TARGET_SESSIONS,
            "deletePhotosAfterDays": account.DELETE_PHOTOS_AFTER_DAYS,
        },
    )
    db.add(school)
    await db.flush()
    made = [_section(school.id, user.id, c) for c in draft.classes]
    db.add_all(section for section, _ in made)
    db.add(
        m.Membership(
            user_id=user.id,
            school_id=school.id,
            role=draft.role,
            is_admin=True,
            section_ids=[section.id for section, _ in made],
        )
    )
    await db.flush()
    db.add_all(student for _, students in made for student in students)
    if draft.consent_signed_by:
        db.add(_consent(school.id, user.id, draft.consent_signed_by))
    user.years_teaching = int(draft.years.rstrip("+").split("-")[0])
    user.preferences = {**user.preferences, "topics": draft.topics}
    await db.commit()
    return await account.get(db, user.id)


def _consent(
    school_id: str, user_id: str, signed_by: str, document_key: str | None = None
) -> m.Consent:
    return m.Consent(
        school_id=school_id,
        kind=account.STUDENT_DATA,
        signed_by=signed_by,
        recorded_by=user_id,
        document_key=document_key,
    )


def _consent_folder(school_id: str) -> str:
    return f"{school_id}/consent/"


async def consent_upload(
    user: CurrentUser, storage: Storage, document: ConsentDocument
) -> ConsentUpload:
    """Where to PUT the scanned form. It counts once its key is sent with record_consent."""
    require(user, "school.manage")
    extension = document.content_type.split("/")[1]
    # One fixed name, so a form uploaded but never recorded is replaced by the next one.
    key = f"{_consent_folder(user.school_id)}form.{extension}"
    url = storage.upload_url(key, document.content_type, document.size)
    return ConsentUpload(url=url, document_key=key)


async def record_consent(
    db: AsyncSession, user: CurrentUser, storage: Storage, consent: ConsentRequest
) -> Account:
    require(user, "school.manage")
    key = consent.document_key
    if key and not key.startswith(_consent_folder(user.school_id)):
        raise not_found("Document", key)
    before = await db.get(m.Consent, (user.school_id, account.STUDENT_DATA))
    replaced = before.document_key if before and key else None
    await db.merge(
        _consent(
            user.school_id,
            user.id,
            consent.signed_by,
            key or (before.document_key if before else None),
        )
    )
    if replaced and replaced != key:
        await storage.delete(replaced)
    await db.commit()
    await audit.record(db, user, "create", "consent", user.school_id)
    return await account.get(db, user.id)


async def update_settings(
    db: AsyncSession, user: CurrentUser, patch: SchoolSettingsPatch
) -> Account:
    require(user, "school.manage")
    school = await db.get_one(m.School, user.school_id, with_for_update=True)
    if patch.name:
        school.name = patch.name
    if patch.delete_photos_after_days:
        school.settings = {
            **school.settings,
            "deletePhotosAfterDays": patch.delete_photos_after_days,
        }
    await db.commit()
    return await account.get(db, user.id)


async def add_section(db: AsyncSession, user: CurrentUser, new: NewSection) -> ClassSection:
    require(user, "sections.create")
    section, students = _section(user.school_id, user.id, new)
    member = await db.get_one(m.Membership, (user.id, user.school_id), with_for_update=True)
    member.section_ids = [*member.section_ids, section.id]
    db.add(section)
    try:
        await db.flush()
    except IntegrityError as exc:
        await db.rollback()
        raise AppError(
            409, "already_exists", f"Class {new.class_level}{new.section} is already added."
        ) from exc
    db.add_all(students)
    await db.commit()
    return (await people.sections(db, user.school_id))[section.id]


async def import_students(
    db: AsyncSession, user: CurrentUser, section_id: str, body: ImportRequest
) -> ImportResult:
    """A preview, or (commit=true) the same rows saved. Any bad row stops the whole save.
    A roll that already exists gets the new name; nobody is removed."""
    scope = require(user, "students.import")
    section = await db.get(m.Section, section_id)
    if (
        section is None
        or section.school_id != user.school_id
        or (scope == "own" and section.teacher_id != user.id)
    ):
        raise not_found("Class", section_id)
    if await db.get(m.Consent, (user.school_id, account.STUDENT_DATA)) is None:
        raise AppError(
            409,
            "consent_required",
            "Record your school's signed consent form in Settings before adding student names.",
        )
    query = select(m.Student).where(
        m.Student.school_id == user.school_id, m.Student.section_id == section_id
    )
    students = {s.roll: s for s in (await db.execute(query)).scalars()}
    try:
        rows = students_csv.parse(body.csv, set(students))
    except students_csv.CsvFormatError as exc:
        raise AppError(422, "invalid_csv", str(exc)) from exc
    if not body.commit or any(r.status == "error" for r in rows):
        return ImportResult(rows=rows, saved=False)
    for row in rows:
        student = students.get(int(row.roll)) or _student(section, int(row.roll), row.name)
        student.name, student.name_bn = row.name, row.name_bn or None
        db.add(student)
    await db.commit()
    await audit.record(db, user, "import", "section", section_id)
    return ImportResult(rows=rows, saved=True)
