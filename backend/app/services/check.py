from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import Scope, require
from app.deps import CurrentUser, SignedIn, not_found
from app.domain import check as domain
from app.repositories import account, bank, people, prove
from app.repositories import check as tests_repo
from app.schemas.bank import BankSighting, Misconception
from app.schemas.check import CheckResults, DiagnosticQuestion, DiagnosticTest, TestSummary
from app.schemas.school import ClassSection
from app.services import audit
from app.services.people import visible_sections


async def visible_tests(
    db: AsyncSession, user: CurrentUser, scope: Scope, test_id: str | None = None
) -> list[tuple[DiagnosticTest, ClassSection]]:
    """Tests of the sections in the caller's scope, each with its section, oldest first."""
    sections = await visible_sections(db, user, scope)
    found = await tests_repo.diagnostics(db, user.school_id, test_id)
    return [(t, sections[t.section_id]) for t in found if t.section_id in sections]


async def test(db: AsyncSession, user: CurrentUser, test_id: str) -> DiagnosticTest:
    found = await visible_tests(db, user, require(user, "tests.read"), test_id)
    if not found:
        raise not_found("Test", test_id)
    await audit.record(db, user, "read", "test", test_id)
    return found[0][0]


async def tests(db: AsyncSession, user: CurrentUser) -> list[TestSummary]:
    scope = require(user, "tests.list")
    sections = await people.sections(db, user.school_id)
    entries = await bank.misconceptions(db, user.school_id)
    summaries = [
        domain.summarize_test(t, sections[t.section_id], entries)
        for t, _ in await visible_tests(db, user, scope)
    ]
    return sorted(summaries, key=lambda s: s.date, reverse=True)


async def check_results(db: AsyncSession, user: CurrentUser, test_id: str) -> CheckResults:
    found = await visible_tests(db, user, require(user, "tests.read"), test_id)
    if not found:
        raise not_found("Test", test_id)
    await audit.record(db, user, "read", "test", test_id)
    return domain.check_results(*found[0], await bank.misconceptions(db, user.school_id))


async def sheet_questions(
    db: AsyncSession, user: CurrentUser, topic: str
) -> list[DiagnosticQuestion]:
    """The printed questions for a topic, the same for every school."""
    require(user, "sheets.read")
    questions = await prove.template(db, topic, "check")
    if not questions:
        raise not_found("Diagnostic sheet", topic)
    return questions


async def bank_list(db: AsyncSession, me: SignedIn) -> list[Misconception]:
    """The shared bank, plus the caller's school's entries once they have one: onboarding shows
    it before there is a school."""
    member = await account.membership(db, me.user_id)
    return list((await bank.misconceptions(db, member.school_id if member else None)).values())


async def bank_entries(db: AsyncSession, user: CurrentUser) -> list[Misconception]:
    require(user, "bank.read")
    return list((await bank.misconceptions(db, user.school_id)).values())


async def bank_entry(db: AsyncSession, user: CurrentUser, entry_id: str) -> Misconception:
    require(user, "bank.read")
    entries = await bank.misconceptions(db, user.school_id)
    found = next((m for key, m in entries.items() if key.lower() == entry_id.lower()), None)
    if found is None:
        raise not_found("Misconception", entry_id)
    return found


async def bank_sightings(db: AsyncSession, user: CurrentUser, entry_id: str) -> list[BankSighting]:
    """Only in the caller's own classes, so it is empty for mentors and principals."""
    require(user, "bank.read")
    return domain.bank_sightings(
        entry_id,
        await tests_repo.diagnostics(db, user.school_id),
        await people.sections(db, user.school_id),
        user.id,
        await bank.misconceptions(db, user.school_id),
    )
