"""Turns a test's waiting photos into answers, matches and patterns. Runs in the worker.

Safe to run again at any point: a sheet that was read is never read twice, and everything worked
out from the answers is worked out afresh.
"""

import asyncio
import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.ai.claude import AIError, AIUnavailable
from app.ai.coach import Coach
from app.ai.reteach import PackWriter
from app.ai.sathi import Assistant
from app.ai.sheets import Crop, OnUsage, Reads, SheetReader
from app.db import models as m
from app.db.session import Database
from app.domain.grading import Cluster, Read, find_clusters, grade
from app.domain.matching import match_misconceptions, predicted_misconceptions
from app.domain.recheck import outcome
from app.pipeline import align
from app.repositories import ai_calls
from app.repositories.check import diagnostics
from app.schemas.check import DiagnosticQuestion, DiagnosticTest
from app.services.notifications import tell
from app.services.notify import Notifier
from app.storage import MissingFile, Storage, crop_key

logger = logging.getLogger(__name__)

SHEETS_AT_ONCE = 4
ALIGN, READ, GRADE, MATCH = range(4)  # PROCESSING_STAGES in src/services/simulated.ts
STAGES = 4


@dataclass(frozen=True)
class Deps:
    database: Database
    storage: Storage
    reader: Callable[[OnUsage], SheetReader]
    coach: Callable[[OnUsage], Coach]
    writer: Callable[[OnUsage], PackWriter]
    sathi: Callable[[OnUsage], Assistant]
    notifier: Notifier
    web_url: str


@dataclass(frozen=True)
class Run:
    """What one run needs to know about its test."""

    deps: Deps
    test_id: str
    school_id: str
    user_id: str  # who asked
    questions: list[DiagnosticQuestion]
    students: dict[int, str]  # roll -> student id
    reader: SheetReader

    @property
    def rolls(self) -> dict[str, int]:
        return {student: roll for roll, student in self.students.items()}


async def _event(run: Run, stage: int, done: int, total: int, kind: str = "progress") -> None:
    percent = 100 if kind == "completed" else round((stage + done / max(total, 1)) * 100 / STAGES)
    async with run.deps.database.sessions() as db:
        db.add(
            m.JobEvent(
                diagnostic_id=run.test_id,
                kind=kind,
                stage=stage,
                percent=percent,
                processed=done,
                total=total,
            )
        )
        await db.commit()


async def process_test(deps: Deps, test_id: str, user_id: str) -> None:
    async with deps.database.sessions() as db:
        row = await db.get(m.Diagnostic, test_id)
        if row is None or row.status != "processing":
            return
        test = (await diagnostics(db, row.school_id, test_id))[0]
        rolls = await db.execute(
            select(m.Student.roll, m.Student.id).where(m.Student.section_id == row.section_id)
        )
        students = {roll: student for roll, student in rolls.all()}
        school_id = row.school_id

    record = ai_calls.recorder(deps.database, school_id, user_id)
    run = Run(deps, test_id, school_id, user_id, test.questions, students, deps.reader(record))
    await _identify(run)
    await _read_all(run)
    await _event(run, GRADE, 0, 1)
    async with deps.database.sessions() as db:
        await save_matches(db, school_id, test_id)
    await _event(run, MATCH, 0, 1)
    await _save_clusters(run)
    await _finish(run)


async def _waiting(run: Run) -> list[m.AnswerSheet]:
    async with run.deps.database.sessions() as db:
        query = (
            select(m.AnswerSheet)
            .where(m.AnswerSheet.diagnostic_id == run.test_id, m.AnswerSheet.status == "waiting")
            .order_by(m.AnswerSheet.created_at, m.AnswerSheet.id)
        )
        return list((await db.execute(query)).scalars())


async def _photo(run: Run, sheet: m.AnswerSheet) -> bytes:
    if sheet.object_key is None:
        raise MissingFile(sheet.id)
    return await run.deps.storage.get(sheet.object_key)


async def _set(run: Run, sheet: m.AnswerSheet, **values: str) -> None:
    async with run.deps.database.sessions() as db:
        await db.execute(update(m.AnswerSheet).where(m.AnswerSheet.id == sheet.id).values(**values))
        await db.commit()


async def _identify(run: Run) -> None:
    """Straightens each photo once to find whose sheet it is, or why it cannot be used. Pictures
    are not kept in memory between stages: a class is up to 150 photos."""
    sheets = await _waiting(run)
    async with run.deps.database.sessions() as db:
        read = await db.execute(
            select(m.AnswerSheet.student_id).where(
                m.AnswerSheet.diagnostic_id == run.test_id, m.AnswerSheet.status == "read"
            )
        )
        taken = {student for student in read.scalars() if student}
    for i, sheet in enumerate(sheets):
        await _event(run, ALIGN, i, len(sheets))
        try:
            page = await asyncio.to_thread(align.straighten, await _photo(run, sheet))
        except MissingFile:
            continue  # the upload never finished; the daily job removes the row
        except align.SheetError as exc:
            await _set(run, sheet, status="failed", failure=exc.reason)
            continue
        student, failure = sheet.student_id, None
        if student is None:
            student, failure = _owner(run, page.code)
        if failure is None and student in taken:
            failure = "duplicate_roll"
        if failure or student is None:
            await _set(run, sheet, status="failed", failure=failure or "no_qr")
            continue
        taken.add(student)
        await _set(run, sheet, student_id=student)


def _owner(run: Run, code: align.SheetCode | None) -> tuple[str | None, str | None]:
    if code is None:
        return None, "no_qr"
    if code.test_id != run.test_id:
        return None, "other_test"
    student = run.students.get(code.roll)
    return student, None if student else "unknown_roll"


async def _read_all(run: Run) -> None:
    sheets = [s for s in await _waiting(run) if s.student_id]
    gate, done = asyncio.Semaphore(SHEETS_AT_ONCE), 0
    await _event(run, READ, 0, len(sheets))

    async def one(sheet: m.AnswerSheet) -> None:
        nonlocal done
        async with gate:
            await _read_sheet(run, sheet)
            done += 1
            await _event(run, READ, done, len(sheets))

    results = await asyncio.gather(*(one(s) for s in sheets), return_exceptions=True)
    errors = [r for r in results if isinstance(r, BaseException)]
    if errors:  # every other sheet is saved; the job is tried again for these
        raise next((e for e in errors if not isinstance(e, AIUnavailable)), errors[0])


async def _read_sheet(run: Run, sheet: m.AnswerSheet) -> None:
    assert sheet.student_id

    def crops(photo: bytes) -> dict[int, Crop]:
        page = align.straighten(photo).image
        boxes = {q.number: (q, align.box(page, q.number)) for q in run.questions}
        return {
            n: Crop(q, align.png(box), align.png(align.enhance(box)))
            for n, (q, box) in boxes.items()
        }

    try:
        cut = await asyncio.to_thread(crops, await _photo(run, sheet))
        reads = await run.reader.read(run.rolls[sheet.student_id], list(cut.values()))
    except MissingFile:
        return
    except AIUnavailable:
        raise
    except AIError as exc:
        logger.warning("sheet %s could not be read: %s", sheet.id, exc)
        await _set(run, sheet, status="failed", failure="unreadable")
        return
    await _save_sheet(run, sheet, sheet.student_id, cut, reads)


async def _save_sheet(
    run: Run, sheet: m.AnswerSheet, student: str, cut: dict[int, Crop], reads: tuple[Reads, Reads]
) -> None:
    """All of a sheet's answers and its 'read' mark are saved together, or not at all."""
    rows: list[m.StudentAnswer | m.LowConfidenceRead] = []
    for q in run.questions:
        first, second = (
            Read(r[q.number].answer, r[q.number].legible, r[q.number].alternatives) for r in reads
        )
        answer, doubt = grade(student, q, first, second)
        rows.append(
            m.StudentAnswer(
                diagnostic_id=run.test_id,
                student_id=student,
                question_number=q.number,
                answer=answer.answer,
                correct=answer.correct,
                confidence=answer.confidence,
            )
        )
        if doubt:
            key = crop_key(run.school_id, run.test_id, student, q.number)
            await run.deps.storage.put(key, cut[q.number].plain, "image/png")
            rows.append(
                m.LowConfidenceRead(
                    diagnostic_id=run.test_id,
                    student_id=student,
                    question_number=q.number,
                    position=run.rolls[student],
                    read_as=doubt.read_as,
                    alternatives=doubt.alternatives,
                    reason=doubt.reason,
                    crop_key=key,
                )
            )
    async with run.deps.database.sessions() as db:
        for table in (m.StudentAnswer, m.LowConfidenceRead):
            await db.execute(
                delete(table).where(table.diagnostic_id == run.test_id, table.student_id == student)
            )
        db.add_all(rows)
        await db.execute(
            update(m.AnswerSheet).where(m.AnswerSheet.id == sheet.id).values(status="read")
        )
        await db.commit()


async def save_matches(db: AsyncSession, school_id: str, test_id: str) -> DiagnosticTest:
    """Works out again who holds which misconception. Also used after a teacher fixes a read.
    Patterns already listed lose or gain the students their answer now belongs to."""
    test = (await diagnostics(db, school_id, test_id))[0]
    students = list(dict.fromkeys(a.student_id for a in test.answers))  # in roll order
    matches = match_misconceptions(
        test.questions, test.answers, students, predicted_misconceptions(test.questions)
    )
    await db.execute(
        delete(m.MisconceptionMatch).where(m.MisconceptionMatch.diagnostic_id == test_id)
    )
    db.add_all(
        m.MisconceptionMatch(
            diagnostic_id=test_id,
            student_id=x.student_id,
            misconception_id=x.misconception_id,
            position=i,
            strength=x.strength,
            evidence=[e.model_dump(by_alias=True) for e in x.evidence],
        )
        for i, x in enumerate(matches)
    )
    now = {(c.question_number, c.answer): c for c in find_clusters(test.questions, test.answers)}
    for old in (
        await db.execute(
            select(m.UnmatchedCluster).where(m.UnmatchedCluster.diagnostic_id == test_id)
        )
    ).scalars():
        current = now.get((old.question_number, old.answer))
        if current:
            old.student_ids = current.student_ids
        elif old.bank_entry_id is None:
            await db.delete(old)
    await db.commit()
    return test


async def save_recheck(db: AsyncSession, school_id: str, test_id: str) -> m.ReCheck | None:
    """Works out before and after again when `test_id` is a re-check's own sheets, or a test that
    was re-checked. The caller commits."""
    query = select(m.ReCheck).where(
        m.ReCheck.school_id == school_id,
        (m.ReCheck.sheets_id == test_id)
        | (
            (m.ReCheck.test_id == test_id)
            & (m.ReCheck.status == "results-in")
            & m.ReCheck.sheets_id.is_not(None)
        ),
    )
    row = (await db.execute(query)).scalar_one_or_none()
    if row is None or row.sheets_id is None:
        return None
    before = (await diagnostics(db, school_id, row.test_id))[0]
    after = (await diagnostics(db, school_id, row.sheets_id))[0]
    found = outcome(before, after)
    row.status, row.date = "results-in", date.fromisoformat(after.date)
    row.students_checked = found.students_checked
    row.average_score_before = found.average_score_before
    row.average_score_after = found.average_score_after
    row.results = [r.model_dump(by_alias=True) for r in found.results]
    return row


async def _save_clusters(run: Run) -> None:
    async with run.deps.database.sessions() as db:
        test = (await diagnostics(db, run.school_id, run.test_id))[0]
    known = {(c.question_number, c.answer) for c in test.unmatched_clusters}
    found = find_clusters(test.questions, test.answers)
    new = [c for c in found if (c.question_number, c.answer) not in known]
    rows = [await _cluster_row(run, c, i) for i, c in enumerate(new, start=len(known))]
    async with run.deps.database.sessions() as db:
        db.add_all(rows)
        await db.commit()


async def _cluster_row(run: Run, cluster: Cluster, position: int) -> m.UnmatchedCluster:
    question = next(q for q in run.questions if q.number == cluster.question_number)
    try:
        named = await run.reader.name_pattern(question, cluster.answer)
        name, note = named.suggested_name, named.note
    except AIUnavailable:
        raise
    except AIError as exc:  # a missing suggestion must not lose the class's results
        logger.warning("no name for a pattern in %s: %s", run.test_id, exc)
        name, note = "", "Ask one of these students to explain their answer."
    return m.UnmatchedCluster(
        id=security.new_id("uc"),
        diagnostic_id=run.test_id,
        position=position,
        question_number=cluster.question_number,
        answer=cluster.answer,
        student_ids=cluster.student_ids,
        note=note,
        suggested_name=name or None,
    )


async def _finish(run: Run) -> None:
    async with run.deps.database.sessions() as db:
        read = await db.scalar(
            select(func.count())
            .select_from(m.AnswerSheet)
            .where(m.AnswerSheet.diagnostic_id == run.test_id, m.AnswerSheet.status == "read")
        )
        status = "completed" if read else "failed"
        await db.execute(
            update(m.Diagnostic)
            .where(m.Diagnostic.id == run.test_id)
            .values(status=status, sheets_uploaded=read or 0)
        )
        # Saved together: the browser opens the results as soon as the status changes.
        recheck = await save_recheck(db, run.school_id, run.test_id) if read else None
        await db.commit()
        test = await db.get_one(m.Diagnostic, run.test_id)
        section = await db.get_one(m.Section, test.section_id)
    await _event(run, MATCH, 1, 1, kind=status)
    if read:
        name = f"{section.class_level}{section.section} {test.topic.capitalize()}"
        title = f"{name} re-check results are in" if recheck else f"{name} answer sheets are read"
        path = f"/app/prove/{recheck.test_id}" if recheck else f"/app/check/{run.test_id}"
        await tell(run.deps, run.school_id, run.user_id, title, path)


async def mark_failed(deps: Deps, test_id: str) -> None:
    """The job gave up. The photos stay waiting, so the teacher can try again."""
    async with deps.database.sessions() as db:
        await db.execute(
            update(m.Diagnostic).where(m.Diagnostic.id == test_id).values(status="failed")
        )
        db.add(
            m.JobEvent(
                diagnostic_id=test_id, kind="failed", stage=0, percent=0, processed=0, total=0
            )
        )
        await db.commit()
