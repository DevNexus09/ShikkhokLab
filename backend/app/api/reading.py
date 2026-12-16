from collections import Counter
from collections.abc import AsyncIterable
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.sse import EventSourceResponse, ServerSentEvent
from procrastinate import App

from app.db.session import Database
from app.deps import Db, User
from app.errors import AppError
from app.pipeline.process import Deps
from app.schemas.bank import Misconception
from app.schemas.check import CheckResults, DiagnosticTest
from app.schemas.envelope import Envelope, Ok
from app.schemas.reading import (
    AssignPhoto,
    ConfirmedAnswer,
    NewBankDraft,
    NewPhotos,
    NewTest,
    Photo,
    PhotoUpload,
    PrintedSheet,
)
from app.services import check, reading
from app.storage import Storage

router = APIRouter(tags=["reading"])

MAX_STREAMS = 10  # open progress streams per person, on one machine
_streams: Counter[str] = Counter()


def get_storage(request: Request) -> Storage:
    storage: Storage = request.app.state.storage
    return storage


def get_queue(request: Request) -> App:
    queue: App = request.app.state.queue
    return queue


def get_deps(request: Request) -> Deps:
    deps: Deps = request.app.state.deps
    return deps


Files = Annotated[Storage, Depends(get_storage)]
Queue = Annotated[App, Depends(get_queue)]
AppDeps = Annotated[Deps, Depends(get_deps)]  # what the worker has too: AI, email, storage


@router.post("/tests")
async def create_test(body: NewTest, db: Db, user: User) -> Envelope[DiagnosticTest]:
    return Envelope(data=await reading.create_test(db, user, body))


@router.get("/tests/{test_id}/sheets")
async def printed_sheets(test_id: str, db: Db, user: User) -> Envelope[list[PrintedSheet]]:
    return Envelope(data=await reading.printed_sheets(db, user, test_id))


@router.get("/tests/{test_id}/photos")
async def photos(test_id: str, db: Db, user: User) -> Envelope[list[Photo]]:
    return Envelope(data=await reading.photos(db, user, test_id))


@router.post("/tests/{test_id}/photos")
async def add_photos(
    test_id: str, body: NewPhotos, db: Db, user: User, storage: Files
) -> Envelope[list[PhotoUpload]]:
    return Envelope(data=await reading.add_photos(db, user, storage, test_id, body.photos))


@router.patch("/tests/{test_id}/photos/{photo_id}")
async def assign_photo(
    test_id: str, photo_id: str, body: AssignPhoto, db: Db, user: User
) -> Envelope[Ok]:
    await reading.assign_photo(db, user, test_id, photo_id, body.student_id)
    return Envelope(data=Ok())


@router.delete("/tests/{test_id}/photos/{photo_id}")
async def remove_photo(
    test_id: str, photo_id: str, db: Db, user: User, storage: Files
) -> Envelope[Ok]:
    await reading.remove_photo(db, user, storage, test_id, photo_id)
    return Envelope(data=Ok())


@router.post("/tests/{test_id}/process")
async def process(test_id: str, db: Db, user: User, queue: Queue) -> Envelope[Ok]:
    await reading.start(db, user, queue, test_id)
    return Envelope(data=Ok())


async def watched_test(test_id: str, db: Db, user: User) -> str:
    """Checked here, before the stream opens, so a refusal is still a normal error response."""
    await reading.ensure_watchable(db, user, test_id)
    if _streams[user.id] >= MAX_STREAMS:
        raise AppError(429, "rate_limited", "Too many open pages. Close some and try again.")
    return test_id


@router.get("/tests/{test_id}/events", response_class=EventSourceResponse)
async def events(
    request: Request,
    test_id: Annotated[str, Depends(watched_test)],
    user: User,
    last_event_id: Annotated[int, Header()] = 0,
) -> AsyncIterable[ServerSentEvent]:
    """Server-sent progress. A browser that reconnects sends Last-Event-ID and misses nothing."""
    database: Database = request.app.state.db
    _streams[user.id] += 1
    try:
        async for event_id, progress in reading.watch(database, test_id, last_event_id):
            yield ServerSentEvent(data=progress, id=str(event_id))
    finally:
        _streams[user.id] -= 1


@router.patch("/tests/{test_id}/answers/{student_id}/{number}")
async def confirm_answer(
    test_id: str,
    student_id: str,
    number: int,
    body: ConfirmedAnswer,
    db: Db,
    user: User,
    storage: Files,
) -> Envelope[CheckResults]:
    return Envelope(
        data=await reading.confirm_answer(
            db, user, storage, test_id, student_id, number, body.answer
        )
    )


@router.get(
    "/tests/{test_id}/crops/{student_id}/{number}",
    response_class=Response,
    responses={200: {"content": {"image/png": {}}, "description": "The answer box"}},
)
async def crop(
    test_id: str, student_id: str, number: int, db: Db, user: User, storage: Files
) -> Response:
    image = await reading.crop(db, user, storage, test_id, student_id, number)
    return Response(image, media_type="image/png", headers={"cache-control": "private, no-store"})


@router.post("/bank/drafts")
async def draft_bank_entry(body: NewBankDraft, db: Db, user: User) -> Envelope[Misconception]:
    entry_id = await reading.draft_bank_entry(db, user, body)
    return Envelope(data=await check.bank_entry(db, user, entry_id))
