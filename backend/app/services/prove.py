from datetime import datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import require
from app.db import models as m
from app.deps import CurrentUser, not_found
from app.domain import prove as domain
from app.domain.check import summarize_test
from app.errors import AppError
from app.repositories import bank
from app.repositories import prove as repo
from app.repositories.practise import DHAKA
from app.schemas.prove import (
    NewReCheck,
    ProveResults,
    ReCheck,
    ReCheckDraft,
    ReCheckRow,
)
from app.services import audit
from app.services.check import visible_tests
from app.services.reading import question_rows


async def rechecks(db: AsyncSession, user: CurrentUser) -> list[ReCheckRow]:
    entries = await bank.misconceptions(db, user.school_id)
    tests = {
        test.id: (test, section)
        for test, section in await visible_tests(db, user, require(user, "rechecks.read"))
    }
    rows = [
        ReCheckRow(recheck=r, test=summarize_test(*tests[r.test_id], entries))
        for r in await repo.rechecks(db, user.school_id)
        if r.test_id in tests
    ]
    await audit.record(db, user, "list", "recheck")
    return sorted(rows, key=lambda row: row.recheck.date, reverse=True)


async def recheck(db: AsyncSession, user: CurrentUser, test_id: str) -> ReCheck:
    tests = await visible_tests(db, user, require(user, "rechecks.read"), test_id)
    found = next((r for r in await repo.rechecks(db, user.school_id) if r.test_id == test_id), None)
    if found is None or not tests:
        raise not_found("Re-check for test", test_id)
    await audit.record(db, user, "read", "recheck", test_id)
    return found


async def recheck_draft(db: AsyncSession, user: CurrentUser, test_id: str) -> ReCheckDraft:
    tests = await visible_tests(db, user, require(user, "rechecks.read"), test_id)
    if not tests:
        raise not_found("Test", test_id)
    test, section = tests[0]
    await audit.record(db, user, "read", "recheck", test_id)
    return domain.recheck_draft(
        test,
        section,
        await bank.misconceptions(db, user.school_id),
        await repo.template(db, test.topic, "recheck"),
    )


async def prove_results(db: AsyncSession, user: CurrentUser, test_id: str) -> ProveResults:
    tests = await visible_tests(db, user, require(user, "rechecks.read"), test_id)
    done = next(
        (
            r
            for r in await repo.rechecks(db, user.school_id)
            if r.test_id == test_id and r.status == "results-in"
        ),
        None,
    )
    if done is None or not tests:
        raise not_found("Re-check results for test", test_id)
    test, section = tests[0]
    entries = await bank.misconceptions(db, user.school_id)
    students = {s.id: s for s in section.students}
    await audit.record(db, user, "read", "recheck", test_id)
    return domain.prove_results(done, summarize_test(test, section, entries), entries, students)


async def create_recheck(db: AsyncSession, user: CurrentUser, new: NewReCheck) -> ReCheck:
    """The re-check of a test, with sheets to print. Each test has one: asking again returns it, so
    sheets printed earlier keep working."""
    tests = await visible_tests(db, user, require(user, "rechecks.run"), new.test_id)
    # Locked, so two taps cannot both add one.
    first = await db.get(m.Diagnostic, new.test_id, with_for_update=True, populate_existing=True)
    if first is None or not tests:
        raise not_found("Test", new.test_id)
    if first.status != "completed" or first.kind != "check":
        raise AppError(409, "not_checked", "Read this test's answer sheets first.")
    row = await repo.recheck_row(db, user.school_id, new.test_id)
    if row and (row.sheets_id or row.status == "results-in"):
        await db.commit()
        return repo.to_recheck(row)
    entries = await bank.misconceptions(db, user.school_id)
    template = await repo.template(db, first.topic, "recheck")
    draft = domain.recheck_draft(*tests[0], entries, template)
    wanted = {e.id for e in draft.misconceptions}
    if new.misconception_ids is not None:
        wanted &= set(new.misconception_ids)
    questions = [
        q for q in draft.questions if any(p.misconception_id in wanted for p in q.predicted)
    ]
    if not questions:
        raise AppError(409, "nothing_to_recheck", "There is no re-check question for this yet.")
    questions = [q.model_copy(update={"number": n}) for n, q in enumerate(questions, start=1)]
    today = datetime.now(DHAKA).date()
    sheets = m.Diagnostic(
        id=security.new_id("t"),
        school_id=user.school_id,
        section_id=first.section_id,
        kind="recheck",
        topic=first.topic,
        title=f"{first.topic.capitalize()} re-check",
        date=today,
        status="draft",
    )
    db.add(sheets)
    await db.flush()
    db.add_all(question_rows(sheets.id, questions))
    if row is None:
        row = m.ReCheck(id=security.new_id("rc"), school_id=user.school_id, test_id=first.id)
        row.students_checked = row.average_score_before = row.average_score_after = 0
        db.add(row)
    row.sheets_id, row.date, row.status, row.results = sheets.id, today, "not-printed", []
    row.questions = [q.model_dump(by_alias=True) for q in questions]
    first.recheck_id = row.id
    await db.commit()
    return repo.to_recheck(row)


async def mark_printed(db: AsyncSession, user: CurrentUser, test_id: str) -> None:
    tests = await visible_tests(db, user, require(user, "rechecks.run"), test_id)
    row = await repo.recheck_row(db, user.school_id, test_id)
    if row is None or not tests:
        raise not_found("Re-check for test", test_id)
    if row.status == "not-printed":
        row.status = "printed"
    await db.commit()
