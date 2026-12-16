"""Shikkhok Sathi. The sample school's answers are scripted; a real school's come from Claude, with
lookups in its own data."""

import logging
import re
import uuid
from collections.abc import AsyncIterator
from datetime import datetime

from pydantic import TypeAdapter
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.claude import AIError
from app.ai.sathi import Answer, Looking, Turn
from app.authz import TEACHERS, require
from app.deps import CurrentUser
from app.domain import sathi as domain
from app.errors import INTERNAL_MESSAGE, AppError
from app.pipeline.process import Deps
from app.ratelimit import limit
from app.repositories import ai_calls, content, people
from app.repositories.practise import DHAKA
from app.schemas.sathi import (
    HelpSnippet,
    SathiEvent,
    SathiMessage,
    SathiQuestion,
    SathiScript,
)
from app.services import budget, switches
from app.services.people import visible_sections
from app.services.sathi_tools import Found, Lookups

logger = logging.getLogger(__name__)

QUESTIONS_PER_HOUR = 60
HOUR = 3600
WHO = {
    "teacher": "a teacher",
    "newTeacher": "a new teacher",
    "mentor": "a mentor who reviews other teachers' practice lessons",
    "principal": "a school leader",
}
SUGGESTED = {
    "teacher": [
        "What went wrong most in my last test?",
        "How can I clear it with the class?",
        "What should I work on in my next practice lesson?",
    ],
    "mentor": ["Which practice sessions are waiting for my review?", "What does FR-01 mean?"],
    "principal": [
        "Which classes need the most help?",
        "Are re-checks showing improvement?",
        "How much are teachers practising?",
    ],
}


async def _is_demo(db: AsyncSession, user: CurrentUser) -> bool:
    return bool((await people.school(db, user.school_id)).settings.get("isDemo"))


async def _scripts(db: AsyncSession) -> list[SathiScript]:
    return TypeAdapter(list[SathiScript]).validate_python(
        await content.app_content(db, "sathiScripts")
    )


def _id() -> str:
    return f"sathi-{uuid.uuid4().hex[:12]}"


async def prepare(db: AsyncSession, user: CurrentUser, body: SathiQuestion) -> SathiMessage | None:
    """Before the stream opens, so a refusal is still a normal error. The sample school's whole
    answer, or None when Claude has to be asked. The role comes from the caller's identity on the
    server, never from the request."""
    require(user, "sathi.ask")
    if await _is_demo(db, user):
        return domain.answer(
            _id(),
            body.question,
            user.role,
            await _scripts(db),
            await content.app_content(db, "sathiFallback"),
            await content.app_content(db, "sathiPrincipalOnly"),
        )
    if not await switches.is_on(db, user.school_id, "aiSathi"):
        raise AppError(
            403,
            "turned_off",
            "Sathi is turned off for your school for now. Please try again later.",
        )
    await budget.ensure_left(db, user.school_id)
    await limit(db, "sathi", user.id, QUESTIONS_PER_HOUR, HOUR)  # also frees the connection
    return None


async def _turns(deps: Deps, user: CurrentUser, body: SathiQuestion) -> list[Turn]:
    """The conversation for Claude, with the teacher's own students' full names taken out."""
    names: list[str] = []
    if user.role in TEACHERS:
        async with deps.database.sessions() as db:
            sections = await visible_sections(db, user, "own", real_names=True)
        names = [s.name for section in sections.values() for s in section.students]
    pattern = "|".join(re.escape(n) for n in sorted(names, key=len, reverse=True) if n)

    def clean(text: str) -> str:
        return re.sub(pattern, "(a student)", text, flags=re.IGNORECASE) if pattern else text

    history = [
        Turn("user" if t.role == "user" else "assistant", clean(t.text)) for t in body.history
    ]
    while history and history[0].role != "user":  # a conversation starts with a question
        history.pop(0)
    asked = f"Today is {datetime.now(DHAKA):%d %B %Y}. The person asking is {WHO[user.role]}."
    return [*history, Turn("user", f"{asked}\n\n{clean(body.question)}")]


async def answer(deps: Deps, user: CurrentUser, body: SathiQuestion) -> AsyncIterator[SathiEvent]:
    found = Found()
    tools = Lookups(deps.database, user, found).tools()
    sathi = deps.sathi(ai_calls.recorder(deps.database, user.school_id, user.id))
    try:
        async for part in sathi.answer(await _turns(deps, user, body), tools):
            if isinstance(part, Looking):
                yield SathiEvent(type="looking")
            elif isinstance(part, Answer):
                yield SathiEvent(
                    type="message",
                    message=SathiMessage(
                        id=_id(),
                        role="sathi",
                        text=part.text,
                        students=found.students or None,
                        confirm=found.confirm,
                        citations=list(found.citations.values()) or None,
                    ),
                )
            else:
                yield SathiEvent(type="text", text=part)
    except AIError as exc:
        logger.warning("sathi could not answer: %s", exc)
        yield SathiEvent(type="error", text=exc.user_message)
    except Exception:
        logger.exception("sathi failed")
        yield SathiEvent(type="error", text=INTERNAL_MESSAGE)


async def suggestions(db: AsyncSession, user: CurrentUser) -> list[str]:
    require(user, "sathi.ask")
    if not await _is_demo(db, user):
        return SUGGESTED["teacher" if user.role in TEACHERS else user.role]
    key = "sathiSuggestedPrincipal" if user.role == "principal" else "sathiSuggested"
    questions = {s.id: s.question for s in await _scripts(db)}
    return [questions[i] for i in await content.app_content(db, key) if i in questions]


async def help_snippets(db: AsyncSession, user: CurrentUser) -> list[HelpSnippet]:
    require(user, "sathi.ask")
    return TypeAdapter(list[HelpSnippet]).validate_python(
        await content.app_content(db, "helpSnippets")
    )
