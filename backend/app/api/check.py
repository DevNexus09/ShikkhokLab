from fastapi import APIRouter

from app.deps import Db, Me, User
from app.schemas.bank import BankSighting, Misconception
from app.schemas.base import Topic
from app.schemas.check import CheckResults, DiagnosticQuestion, DiagnosticTest, TestSummary
from app.schemas.envelope import Envelope
from app.services import check

router = APIRouter(tags=["check"])


@router.get("/tests")
async def tests(db: Db, user: User) -> Envelope[list[TestSummary]]:
    return Envelope(data=await check.tests(db, user))


@router.get("/tests/{test_id}")
async def test(test_id: str, db: Db, user: User) -> Envelope[DiagnosticTest]:
    return Envelope(data=await check.test(db, user, test_id))


@router.get("/tests/{test_id}/results")
async def results(test_id: str, db: Db, user: User) -> Envelope[CheckResults]:
    return Envelope(data=await check.check_results(db, user, test_id))


@router.get("/sheets/{topic}/questions")
async def sheet_questions(topic: Topic, db: Db, user: User) -> Envelope[list[DiagnosticQuestion]]:
    return Envelope(data=await check.sheet_questions(db, user, topic))


@router.get("/bank")
async def bank(db: Db, me: Me) -> Envelope[list[Misconception]]:
    return Envelope(data=await check.bank_list(db, me))


@router.get("/bank/{entry_id}")
async def bank_entry(entry_id: str, db: Db, user: User) -> Envelope[Misconception]:
    return Envelope(data=await check.bank_entry(db, user, entry_id))


@router.get("/bank/{entry_id}/sightings")
async def bank_sightings(entry_id: str, db: Db, user: User) -> Envelope[list[BankSighting]]:
    return Envelope(data=await check.bank_sightings(db, user, entry_id))
