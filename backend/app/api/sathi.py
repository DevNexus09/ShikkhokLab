from collections.abc import AsyncIterable
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.sse import EventSourceResponse

from app.api.reading import AppDeps
from app.deps import Db, User
from app.schemas.envelope import Envelope
from app.schemas.sathi import HelpSnippet, SathiEvent, SathiMessage, SathiQuestion
from app.services import sathi

router = APIRouter(tags=["sathi"])


async def prepared(body: SathiQuestion, db: Db, user: User) -> SathiMessage | None:
    return await sathi.prepare(db, user, body)


@router.post("/sathi/messages", response_class=EventSourceResponse)
async def ask(
    body: SathiQuestion,
    user: User,
    deps: AppDeps,
    scripted: Annotated[SathiMessage | None, Depends(prepared)],
) -> AsyncIterable[SathiEvent]:
    """Server-sent events: text as it is written, then the whole message."""
    if scripted:
        yield SathiEvent(type="message", message=scripted)
        return
    async for event in sathi.answer(deps, user, body):
        yield event


@router.get("/sathi/suggestions")
async def suggestions(db: Db, user: User) -> Envelope[list[str]]:
    return Envelope(data=await sathi.suggestions(db, user))


@router.get("/help/snippets")
async def help_snippets(db: Db, user: User) -> Envelope[list[HelpSnippet]]:
    return Envelope(data=await sathi.help_snippets(db, user))
