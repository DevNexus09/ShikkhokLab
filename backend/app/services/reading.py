"""Check, from a new test to its results: print, upload, read, and fix what was unclear."""

import asyncio
import secrets
import time
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta

from procrastinate import App
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import require
from app.db import models as m
from app.db.session import Database
from app.deps import CurrentUser, not_found
from app.domain.equivalence import tidy
from app.domain.grading import is_correct
from app.errors import AppError
from app.jobs.queue import enqueue_reading
from app.pipeline.align import qr_rows, qr_text
from app.pipeline.process import save_matches, save_recheck
from app.repositories import prove
from app.repositories.check import diagnostics
from app.repositories.practise import DHAKA
from app.schemas.check import CheckResults, DiagnosticQuestion, DiagnosticTest
from app.schemas.reading import (
    NewBankDraft,
    NewPhoto,
    NewTest,
    Photo,
    PhotoUpload,
    PrintedSheet,
    ReadingProgress,
)
from app.services import account, audit, budget, check, quality
from app.storage import MAX_UPLOAD_BYTES, MissingFile, Storage, photo_folder

DAY = timedelta(days=1)
# Reading a photo costs money: enough for every class of a school, not for a runaway script.
PHOTOS_PER_SCHOOL_PER_DAY = 1000
# The page is fine and only its owner is unknown.
ASSIGNABLE = ("no_qr", "unknown_roll", "duplicate_roll")
EXTENSIONS = {"image/jpeg": "jpg", "image/png": "png"}
POLL_SECONDS = 1.0
MAX_STREAM_SECONDS = 900


async def _own_test(db: AsyncSession, user: CurrentUser, test_id: str) -> m.Diagnostic:
    require(user, "tests.run")
    query = (
        select(m.Diagnostic)
        .join(m.Section, m.Section.id == m.Diagnostic.section_id)
        .where(
            m.Diagnostic.id == test_id,
            m.Diagnostic.school_id == user.school_id,
            m.Section.teacher_id == user.id,
        )
    )
    found = (await db.execute(query)).scalar_one_or_none()
    if found is None:
        raise not_found("Test", test_id)
    return found


def question_rows(test_id: str, questions: list[DiagnosticQuestion]) -> list[m.Question]:
    return [
        m.Question(
            diagnostic_id=test_id,
            number=q.number,
            prompt=q.prompt,
            prompt_bn=q.prompt_bn,
            correct_answer=q.correct_answer,
            predicted=[p.model_dump(by_alias=True) for p in q.predicted],
        )
        for q in questions
    ]


async def create_test(db: AsyncSession, user: CurrentUser, new: NewTest) -> DiagnosticTest:
    """A test to print. One that is still being prepared for this class and topic is used again,
    so sheets printed earlier keep working."""
    require(user, "tests.run")
    section = await db.get(m.Section, new.section_id, with_for_update=True)
    if section is None or section.school_id != user.school_id or section.teacher_id != user.id:
        raise not_found("Class", new.section_id)
    questions = await prove.template(db, new.topic, "check")
    if not questions:
        raise not_found("Diagnostic sheet", new.topic)
    test_id = await db.scalar(
        select(m.Diagnostic.id).where(
            m.Diagnostic.section_id == section.id,
            m.Diagnostic.topic == new.topic,
            m.Diagnostic.kind == "check",
            m.Diagnostic.status == "draft",
        )
    )
    if test_id is None:
        test_id = security.new_id("t")
        db.add(
            m.Diagnostic(
                id=test_id,
                school_id=user.school_id,
                section_id=section.id,
                topic=new.topic,
                title=f"{new.topic.capitalize()} diagnostic",
                date=datetime.now(DHAKA).date(),
                status="draft",
            )
        )
        await db.flush()
        db.add_all(question_rows(test_id, questions))
    await db.commit()
    return (await diagnostics(db, user.school_id, test_id))[0]


async def printed_sheets(db: AsyncSession, user: CurrentUser, test_id: str) -> list[PrintedSheet]:
    test = await _own_test(db, user, test_id)
    students = await db.execute(
        select(m.Student.roll, m.Student.name)
        .where(m.Student.section_id == test.section_id)
        .order_by(m.Student.roll)
    )
    sheets = [
        PrintedSheet(roll=roll, name=name, qr=qr_rows(qr_text(test_id, roll)))
        for roll, name in students.all()
    ]
    await audit.record(db, user, "print", "test", test_id)
    return sheets


async def add_photos(
    db: AsyncSession, user: CurrentUser, storage: Storage, test_id: str, photos: list[NewPhoto]
) -> list[PhotoUpload]:
    test = await _own_test(db, user, test_id)
    if any(p.size > MAX_UPLOAD_BYTES for p in photos):
        raise AppError(413, "too_large", "Each photo can be at most 8 MB.")
    if await db.get(m.Consent, (user.school_id, account.STUDENT_DATA)) is None:
        raise AppError(
            409,
            "consent_required",
            "Record your school's signed consent form in Settings before uploading answer sheets.",
        )
    await budget.ensure_left(db, user.school_id)
    # Locked, so uploads at the same moment cannot pass the limit together.
    await db.get_one(m.School, user.school_id, with_for_update=True)
    recent = await db.scalar(
        select(func.count())
        .select_from(m.AnswerSheet)
        .where(
            m.AnswerSheet.school_id == user.school_id,
            m.AnswerSheet.created_at > datetime.now(UTC) - DAY,
        )
    )
    if (recent or 0) + len(photos) > PHOTOS_PER_SCHOOL_PER_DAY:
        raise AppError(429, "rate_limited", "Your school has reached today's limit for photos.")
    await budget.ensure_photos_left(db, user, len(photos))
    uploads = []
    now = datetime.now(UTC)
    for i, photo in enumerate(photos):
        sheet_id = security.new_id("as")
        key = f"{photo_folder(user.school_id)}{test.id}/{sheet_id}.{EXTENSIONS[photo.content_type]}"
        db.add(
            m.AnswerSheet(
                id=sheet_id,
                school_id=user.school_id,
                diagnostic_id=test.id,
                object_key=key,
                created_at=now + timedelta(microseconds=i),  # keeps the order they were picked in
            )
        )
        url = storage.upload_url(key, photo.content_type, photo.size)
        uploads.append(PhotoUpload(id=sheet_id, url=url))
    await db.commit()
    return uploads


async def photos(db: AsyncSession, user: CurrentUser, test_id: str) -> list[Photo]:
    await _own_test(db, user, test_id)
    rows = await db.execute(
        select(m.AnswerSheet)
        .where(m.AnswerSheet.diagnostic_id == test_id)
        .order_by(m.AnswerSheet.created_at, m.AnswerSheet.id)
    )
    return [
        Photo.model_validate(
            {"id": s.id, "status": s.status, "student_id": s.student_id, "failure": s.failure}
        )
        for s in rows.scalars()
    ]


async def _open_photo(
    db: AsyncSession, user: CurrentUser, test_id: str, photo_id: str
) -> m.AnswerSheet:
    """A photo that has not been read. Read ones stay: their answers are in the results."""
    await _own_test(db, user, test_id)
    test = await db.get_one(m.Diagnostic, test_id, with_for_update=True, populate_existing=True)
    if test.status == "processing":  # the worker may be reading this very photo
        raise AppError(409, "being_read", "Wait until the photos have been read.")
    sheet = await db.get(m.AnswerSheet, photo_id, with_for_update=True)
    if sheet is None or sheet.diagnostic_id != test_id:
        raise not_found("Photo", photo_id)
    if sheet.status == "read":
        raise AppError(409, "already_read", "This photo has already been read.")
    return sheet


async def remove_photo(
    db: AsyncSession, user: CurrentUser, storage: Storage, test_id: str, photo_id: str
) -> None:
    sheet = await _open_photo(db, user, test_id, photo_id)
    if sheet.object_key:
        await storage.delete(sheet.object_key)
    await db.delete(sheet)
    await db.commit()


async def assign_photo(
    db: AsyncSession, user: CurrentUser, test_id: str, photo_id: str, student_id: str
) -> None:
    """For a photo whose QR code could not be read: the teacher says whose it is."""
    sheet = await _open_photo(db, user, test_id, photo_id)
    if sheet.failure not in (None, *ASSIGNABLE):  # reading it again would only cost money
        raise AppError(409, "take_again", "This photo cannot be used. Please take it again.")
    test = await db.get_one(m.Diagnostic, test_id)
    student = await db.get(m.Student, student_id)
    if student is None or student.section_id != test.section_id:
        raise not_found("Student", student_id)
    sheet.student_id, sheet.status, sheet.failure = student_id, "waiting", None
    await db.commit()


async def start(db: AsyncSession, user: CurrentUser, queue: App, test_id: str) -> None:
    """Asks the worker to read every waiting photo. Asking twice changes nothing."""
    await _own_test(db, user, test_id)
    test = await db.get_one(m.Diagnostic, test_id, with_for_update=True, populate_existing=True)
    if test.status == "processing":
        await db.commit()
        return
    waiting = await db.scalar(
        select(func.count())
        .select_from(m.AnswerSheet)
        .where(m.AnswerSheet.diagnostic_id == test_id, m.AnswerSheet.status == "waiting")
    )
    if not waiting:
        raise AppError(409, "no_photos", "Add at least one photo first.")
    await budget.ensure_left(db, user.school_id)
    before = test.status
    if before == "draft":
        test.date = datetime.now(DHAKA).date()
    test.status = "processing"
    await db.execute(delete(m.JobEvent).where(m.JobEvent.diagnostic_id == test_id))
    await db.commit()
    try:
        await enqueue_reading(queue, test_id, user.id)
    except Exception:
        test.status = before
        await db.commit()
        raise


async def watch(
    database: Database, test_id: str, after: int
) -> AsyncIterator[tuple[int, ReadingProgress]]:
    """Progress as the worker reports it, from event `after` on, until the run ends or the stream
    is 15 minutes old; the browser then reconnects and goes on from the last event."""
    last = after
    started = time.monotonic()
    while time.monotonic() - started < MAX_STREAM_SECONDS:
        async with database.sessions() as db:
            query = (
                select(m.JobEvent)
                .where(m.JobEvent.diagnostic_id == test_id, m.JobEvent.id > last)
                .order_by(m.JobEvent.id)
            )
            events = list((await db.execute(query)).scalars())
            status = await db.scalar(select(m.Diagnostic.status).where(m.Diagnostic.id == test_id))
        for e in events:
            last = e.id
            yield (
                e.id,
                ReadingProgress.model_validate(
                    {
                        "kind": e.kind,
                        "stage": e.stage,
                        "percent": e.percent,
                        "processed": e.processed,
                        "total": e.total,
                    }
                ),
            )
            if e.kind != "progress":
                return
        if not events and status != "processing":  # ended before this browser started listening
            kind = "completed" if status == "completed" else "failed"
            yield (
                last,
                ReadingProgress.model_validate(
                    {"kind": kind, "stage": 3, "percent": 100, "processed": 1, "total": 1}
                ),
            )
            return
        await asyncio.sleep(POLL_SECONDS)


async def ensure_watchable(db: AsyncSession, user: CurrentUser, test_id: str) -> None:
    await _own_test(db, user, test_id)
    await db.commit()  # gives the connection back: the stream can stay open for minutes


async def confirm_answer(
    db: AsyncSession,
    user: CurrentUser,
    storage: Storage,
    test_id: str,
    student_id: str,
    number: int,
    answer: str,
) -> CheckResults:
    """A teacher settles what a student wrote. The matches are worked out again."""
    await _own_test(db, user, test_id)
    row = await db.get(m.StudentAnswer, (test_id, student_id, number), with_for_update=True)
    if row is None:
        raise not_found("Answer", f"{student_id} Q{number}")
    test = (await diagnostics(db, user.school_id, test_id))[0]
    question = next(q for q in test.questions if q.number == number)
    row.answer = tidy(answer)
    row.correct = is_correct(question, row.answer)
    row.confidence, row.confirmed_by = "high", user.id
    doubt = await db.get(m.LowConfidenceRead, (test_id, student_id, number))
    if doubt:
        doubt.resolved = True
        await quality.keep(db, storage, user.school_id, doubt, question, row.answer)
    await db.flush()
    await save_matches(db, user.school_id, test_id)
    await save_recheck(db, user.school_id, test_id)
    await audit.record(db, user, "confirm-answer", "test", test_id)
    return await check.check_results(db, user, test_id)


async def crop(
    db: AsyncSession,
    user: CurrentUser,
    storage: Storage,
    test_id: str,
    student_id: str,
    number: int,
) -> bytes:
    """The photographed answer box of an unclear read."""
    await _own_test(db, user, test_id)
    doubt = await db.get(m.LowConfidenceRead, (test_id, student_id, number))
    missing = not_found("Photo", f"{student_id} Q{number}")
    if doubt is None or doubt.crop_key is None:
        raise missing
    try:
        return await storage.get(doubt.crop_key)
    except MissingFile as exc:
        raise missing from exc


async def draft_bank_entry(db: AsyncSession, user: CurrentUser, draft: NewBankDraft) -> str:
    """Saves a pattern the teacher has named as a bank entry that only their school sees."""
    require(user, "tests.run")
    cluster = await db.get(m.UnmatchedCluster, draft.cluster_id, with_for_update=True)
    if cluster is None:
        raise not_found("Pattern", draft.cluster_id)
    try:
        test = await _own_test(db, user, cluster.diagnostic_id)
    except AppError as exc:
        raise not_found("Pattern", draft.cluster_id) from exc
    if cluster.bank_entry_id:
        raise AppError(409, "already_named", "This pattern is already in your bank.")
    question = await db.get_one(m.Question, (test.id, cluster.question_number))
    entry = m.Misconception(
        id=f"MY-{secrets.token_hex(3).upper()}",
        school_id=user.school_id,
        position=999,
        topic=test.topic,
        title={"en": draft.title, "bn": draft.title},
        description=draft.description,
        detection_rule=f'Writes {cluster.answer} for "{question.prompt}"',
        example_item=question.prompt,
        example_wrong_answer=cluster.answer,
        example_correct_answer=question.correct_answer,
        ai_behaviour={
            "says": {"en": cluster.answer, "bn": cluster.answer},
            "insistsWhen": "Not written yet.",
            "convincedBy": "Not written yet.",
        },
        clearing_moves=[],
        nctb={"classLevel": 7, "chapter": "Not linked yet", "learningOutcome": "Not linked yet"},
        prevalence=0,
    )
    db.add(entry)
    await db.flush()
    cluster.bank_entry_id, cluster.suggested_name = entry.id, draft.title
    await db.commit()
    return entry.id
