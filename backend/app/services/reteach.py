"""Reteach packs: written by a job, then changed by the teacher."""

import logging
from collections.abc import Sequence
from datetime import datetime

from procrastinate import App
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.ai.claude import AIError
from app.ai.reteach import Brief, BriefGroup, PackWriter
from app.authz import require
from app.db import models as m
from app.deps import CurrentUser, not_found
from app.domain import groups as grouping
from app.domain import reteach as domain
from app.errors import AppError
from app.jobs.queue import enqueue_reteach
from app.pipeline.process import Deps
from app.ratelimit import limit
from app.repositories import ai_calls, bank, people
from app.repositories import prove as repo
from app.repositories.check import diagnostics
from app.repositories.practise import DHAKA
from app.schemas.base import Schema
from app.schemas.check import DiagnosticTest
from app.schemas.prove import (
    GroupMove,
    GroupText,
    PackEdit,
    PackStatus,
    ReteachPack,
    ReteachText,
    WorksheetText,
)
from app.services import audit, budget
from app.services.check import visible_tests
from app.services.notifications import tell

logger = logging.getLogger(__name__)

MAX_EDIT_CHARS = 100_000
REWRITES_PER_HOUR = 20
HOUR = 3600


async def _own_test(
    db: AsyncSession, user: CurrentUser, action: str, test_id: str
) -> DiagnosticTest | None:
    found = await visible_tests(db, user, require(user, action), test_id)
    return found[0][0] if found else None


async def _own_pack(
    db: AsyncSession, user: CurrentUser, action: str, test_id: str
) -> tuple[DiagnosticTest, m.ReteachPack]:
    """A finished pack of the caller's own test, locked until the next commit."""
    test = await _own_test(db, user, action, test_id)
    row = await repo.pack_row(db, user.school_id, test_id, lock=True)
    if test is None or row is None or row.status != "ready":
        raise not_found("Reteach pack for test", test_id)
    return test, row


async def pack(db: AsyncSession, user: CurrentUser, test_id: str) -> ReteachPack:
    test = await _own_test(db, user, "reteach.read", test_id)
    found = await repo.reteach_pack(db, user.school_id, test_id)
    if found is None or test is None:
        raise not_found("Reteach pack for test", test_id)
    await audit.record(db, user, "read", "reteach-pack", test_id)
    return found


async def status(db: AsyncSession, user: CurrentUser, test_id: str) -> PackStatus:
    if await _own_test(db, user, "reteach.read", test_id) is None:
        raise not_found("Test", test_id)
    row = await repo.pack_row(db, user.school_id, test_id)
    return PackStatus.model_validate({"status": row.status if row else "none"})


async def generate(db: AsyncSession, user: CurrentUser, queue: App, test_id: str) -> None:
    """Asks the worker to write the pack. One that is ready or being written is left alone."""
    if await _own_test(db, user, "reteach.edit", test_id) is None:
        raise not_found("Test", test_id)
    # Locked, so two taps cannot both add a pack.
    test = await db.get_one(m.Diagnostic, test_id, with_for_update=True, populate_existing=True)
    if test.status != "completed" or test.kind != "check":
        raise AppError(409, "not_checked", "Read this test's answer sheets first.")
    row = await repo.pack_row(db, user.school_id, test_id)
    if row is None or row.status == "failed":
        await budget.ensure_left(db, user.school_id)
    if row is None:
        row = m.ReteachPack(
            id=security.new_id("rp"),
            school_id=user.school_id,
            test_id=test_id,
            title="",
            pack_date=datetime.now(DHAKA).date(),
            groups=[],
            lesson_plan=[],
            worksheets=[],
        )
        db.add(row)
    elif row.status != "failed":
        await db.commit()
        return
    row.status = "generating"
    await db.commit()
    try:
        await enqueue_reteach(queue, test_id, user.id)
    except Exception:
        row.status = "failed"
        await db.commit()
        raise


async def move(db: AsyncSession, user: CurrentUser, test_id: str, change: GroupMove) -> ReteachPack:
    test, row = await _own_pack(db, user, "reteach.edit", test_id)
    groups = repo.to_pack(row).groups
    if not any(change.student_id in g.student_ids for g in groups):
        raise not_found("Student", change.student_id)
    if not any(g.id == change.to_group_id for g in groups):
        raise not_found("Group", change.to_group_id)
    held = grouping.held_by_student(test)
    if problem := grouping.move_problem(groups, held, change.student_id, change.to_group_id):
        raise AppError(409, "cannot_move", problem)
    moved = grouping.move_student(groups, change.student_id, change.to_group_id)
    row.groups = _stored(moved)
    row.version += 1
    await audit.record(db, user, "edit", "reteach-pack", test_id)
    return repo.to_pack(row)


async def edit(db: AsyncSession, user: CurrentUser, test_id: str, change: PackEdit) -> ReteachPack:
    """The teacher's own words. Steps and worksheets can be reworded, not added or removed."""
    _, row = await _own_pack(db, user, "reteach.edit", test_id)
    if len(change.model_dump_json()) > MAX_EDIT_CHARS:
        raise AppError(413, "too_large", "That is too much text for one pack.")
    before = repo.to_pack(row)
    steps, sheets = change.lesson_plan, change.worksheets
    if (steps is not None and [s.id for s in steps] != [s.id for s in before.lesson_plan]) or (
        sheets is not None
        and [(w.id, w.group_id) for w in sheets] != [(w.id, w.group_id) for w in before.worksheets]
    ):
        raise AppError(409, "pack_changed", "This pack has changed. Reload the page and try again.")
    if steps is not None:
        row.lesson_plan = _stored(steps)
    if sheets is not None:
        row.worksheets = _stored(sheets)
    row.version += 1
    row.bn_text = None  # the Bangla version no longer says the same
    await audit.record(db, user, "edit", "reteach-pack", test_id)
    return repo.to_pack(row)


def _stored(items: Sequence[Schema]) -> list[dict[str, object]]:
    return [i.model_dump(by_alias=True) for i in items]


async def rewrite_bangla(
    db: AsyncSession, user: CurrentUser, deps: Deps, test_id: str
) -> ReteachText:
    """The pack's text in simple Bangla: written once, then kept until the pack is edited."""
    _, row = await _own_pack(db, user, "reteach.edit", test_id)
    if row.bn_text:
        kept = ReteachText.model_validate(row.bn_text)
        await db.commit()
        return kept
    await budget.ensure_left(db, user.school_id)
    version = row.version
    ready = repo.to_pack(row)
    text = ReteachText(
        lesson_plan=ready.lesson_plan,
        groups={g.id: GroupText(focus=g.focus, activity=g.activity) for g in ready.groups},
        worksheets={
            w.id: WorksheetText(title=w.title, instructions=w.instructions)
            for w in ready.worksheets
        },
    )
    await limit(db, "rewrite-bn", user.id, REWRITES_PER_HOUR, HOUR)  # also frees the connection
    writer = deps.writer(ai_calls.recorder(deps.database, user.school_id, user.id))
    try:
        written = await writer.bangla(text)
        if problems := domain.bangla_problems(written, text):
            written = await writer.bangla(text, problems)
            problems = domain.bangla_problems(written, text)
    except AIError as exc:
        raise AppError(503, "ai_unavailable", exc.user_message) from exc
    if problems:
        logger.warning("pack for %s: Bangla not usable: %s", test_id, problems)
        raise AppError(503, "ai_unavailable", AIError.user_message)
    await db.execute(
        update(m.ReteachPack)
        .where(m.ReteachPack.test_id == test_id, m.ReteachPack.version == version)
        .values(bn_text=written.model_dump(by_alias=True))
    )
    await db.commit()
    return written


async def checked_draft(
    writer: PackWriter, brief: Brief, groups: list[grouping.Group]
) -> domain.PackDraft:
    """A draft that code accepts, asking once more if needed. Answers that still cannot be checked
    are left in: build_pack marks them for the teacher."""
    draft = await writer.draft(brief)
    problems = domain.broken_parts(draft, groups, brief.moves) + domain.wrong_answers(draft)
    if problems:
        logger.info("reteach pack: asking again: %s", problems)
        draft = await writer.draft(brief, problems)
        if broken := domain.broken_parts(draft, groups, brief.moves):
            raise ValueError(f"the reteach pack is not usable: {broken}")
    return draft


async def write_pack(deps: Deps, test_id: str, user_id: str) -> None:
    """The job. Safe to run again: a pack that is ready is left alone."""
    async with deps.database.sessions() as db:
        row = await db.get_one(m.Diagnostic, test_id)
        waiting = await repo.pack_row(db, row.school_id, test_id)
        if waiting is None or waiting.status != "generating":
            return
        test = (await diagnostics(db, row.school_id, test_id))[0]
        section = (await people.sections(db, row.school_id))[test.section_id]
        entries = await bank.misconceptions(db, row.school_id)
        school_id = row.school_id
    groups = grouping.build_groups(test, entries)
    brief = Brief(
        topic=test.topic,
        class_level=section.class_level,
        groups=[
            BriefGroup(
                id=g.id,
                students=len(g.student_ids),
                entry=entries[g.misconception_id] if g.misconception_id else None,
            )
            for g in groups
        ],
    )
    writer = deps.writer(ai_calls.recorder(deps.database, school_id, user_id))
    draft = await checked_draft(writer, brief, groups)
    title = f"{section.class_level}{section.section} {test.topic.capitalize()}"
    student_groups, plan, worksheets = domain.build_pack(draft, groups)
    async with deps.database.sessions() as db:
        await db.execute(
            update(m.ReteachPack)
            .where(m.ReteachPack.test_id == test_id)
            .values(
                status="ready",
                title=title,
                groups=_stored(student_groups),
                lesson_plan=_stored(plan),
                worksheets=_stored(worksheets),
            )
        )
        await db.commit()
    notice = f"Your reteach pack for {title} is ready"
    await tell(deps, school_id, user_id, notice, f"/app/reteach/{test_id}")


async def mark_failed(deps: Deps, test_id: str) -> None:
    """The job gave up, so the teacher can ask again."""
    async with deps.database.sessions() as db:
        await db.execute(
            update(m.ReteachPack)
            .where(m.ReteachPack.test_id == test_id, m.ReteachPack.status == "generating")
            .values(status="failed")
        )
        await db.commit()
