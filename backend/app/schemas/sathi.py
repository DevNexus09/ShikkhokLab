from typing import Literal

from pydantic import Field

from app.schemas.base import Schema


class SathiAction(Schema):
    label: str
    to: str
    state: dict[str, str] | None = None


class SathiCitation(Schema):
    label: str
    to: str | None = None


class SathiTable(Schema):
    columns: list[str]
    rows: list[list[str]]


class SathiRun(Schema):
    """What the app does when the teacher presses the button. The server only proposes it."""

    task: Literal["share_session", "create_recheck", "generate_pack"]
    id: str  # of the session or test


class SathiConfirm(Schema):
    prompt: str
    working: str
    done: str
    action: SathiAction
    run: SathiRun | None = None  # left out in the sample school, where nothing is really done


class SathiMessage(Schema):
    id: str
    role: Literal["user", "sathi"]
    text: str
    students: list[str] | None = None
    table: SathiTable | None = None
    confirm: SathiConfirm | None = None
    citations: list[SathiCitation] | None = None
    actions: list[SathiAction] | None = None


class SathiScript(Schema):
    id: str
    question: str
    keywords: list[str]
    answer: str
    teacher_only: bool | None = None
    students: list[str] | None = None
    table: SathiTable | None = None
    confirm: SathiConfirm | None = None
    citations: list[SathiCitation]
    actions: list[SathiAction]


class SathiTurn(Schema):
    role: Literal["user", "sathi"]
    text: str = Field(max_length=2000)


class SathiQuestion(Schema):
    question: str = Field(min_length=1, max_length=2000)
    history: list[SathiTurn] = Field(default=[], max_length=10)  # kept by the browser only


class SathiEvent(Schema):
    """text: more of the answer. looking: drop the text so far, a lookup is running. message: the
    whole answer, in place of the text. error: `text` says what went wrong."""

    type: Literal["text", "looking", "message", "error"]
    text: str | None = None
    message: SathiMessage | None = None


class HelpSnippet(Schema):
    id: str
    title: str
    body: str
    keywords: list[str]
