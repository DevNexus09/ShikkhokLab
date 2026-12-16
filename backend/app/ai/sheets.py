"""Reads answer boxes (contract A1) and suggests names for shared wrong answers (A2)."""

import asyncio
import base64
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from anthropic.types.beta import BetaContentBlockParam
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.ai.claude import AIInvalidOutput, AIUsage, ClaudeClient
from app.schemas.check import DiagnosticQuestion

PROMPTS = Path(__file__).parent / "prompts"
READ_PROMPT, NAME_PROMPT = "read_box.v1", "name_pattern.v1"
MAX_NAME, MAX_NOTE = 80, 400


class Output(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class BoxRead(Output):
    number: int
    answer: str
    legible: bool
    alternatives: list[str]


class SheetRead(Output):
    boxes: list[BoxRead]


class PatternName(Output):
    suggested_name: str
    note: str


@dataclass(frozen=True)
class Crop:
    """One answer box as PNG: as photographed, and with the contrast raised."""

    question: DiagnosticQuestion
    plain: bytes
    enhanced: bytes


Reads = dict[int, BoxRead]  # by question number
OnUsage = Callable[[AIUsage], Awaitable[None]]


class SheetReader(Protocol):
    async def read(self, roll: int, crops: Sequence[Crop]) -> tuple[Reads, Reads]:
        """Two independent reads of the same boxes."""
        ...

    async def name_pattern(self, question: DiagnosticQuestion, answer: str) -> PatternName: ...


def as_data(text: str) -> str:
    """Someone's words, unable to close the tag they are put in. A plain < stays: it is maths."""
    return text.replace("</", "< /")


def prompt_text(name: str) -> str:
    return (PROMPTS / f"{name}.md").read_text(encoding="utf-8")


def _form(question: DiagnosticQuestion) -> str:
    """The shape of an answer, without giving the answer away."""
    answer = question.correct_answer
    if "," in answer:
        return "a list, like a, b, c"
    if "/" in answer:
        return "a fraction, like a/b"
    if any(c.isdigit() for c in answer):
        return "a number"
    return "a word or short phrase"


class ClaudeSheetReader:
    def __init__(self, client: ClaudeClient, on_usage: OnUsage) -> None:
        self._client = client
        self._on_usage = on_usage

    async def read(self, roll: int, crops: Sequence[Crop]) -> tuple[Reads, Reads]:
        first, second = await asyncio.gather(
            self._read_once([(c.question, c.plain) for c in crops]),
            self._read_once([(c.question, c.enhanced) for c in crops]),
        )
        return first, second

    async def _read_once(self, boxes: list[tuple[DiagnosticQuestion, bytes]]) -> Reads:
        """All boxes of one sheet in one call. Only the boxes are sent: never a name or roll."""
        content: list[BetaContentBlockParam] = []
        for question, image in boxes:
            about = f"Question {question.number}: {question.prompt}\nForm: {_form(question)}"
            content += [
                {"type": "text", "text": about},
                {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": "image/png",
                        "data": base64.b64encode(image).decode(),
                    },
                },
            ]
        result = await self._client.parse(
            READ_PROMPT,
            system=prompt_text(READ_PROMPT),
            messages=[{"role": "user", "content": content}],
            output_model=SheetRead,
            effort="low",
        )
        await self._on_usage(result.usage)
        reads = {b.number: b for b in result.output.boxes}
        if reads.keys() != {q.number for q, _ in boxes}:
            raise AIInvalidOutput("the answer did not cover every box exactly once")
        return reads

    async def name_pattern(self, question: DiagnosticQuestion, answer: str) -> PatternName:
        about = (
            f"Question: {question.prompt}\nRight answer: {question.correct_answer}\n"
            f"What the students wrote: {answer}"
        )
        result = await self._client.parse(
            NAME_PROMPT,
            system=prompt_text(NAME_PROMPT),
            messages=[{"role": "user", "content": about}],
            output_model=PatternName,
            effort="low",
        )
        await self._on_usage(result.usage)
        return PatternName(
            suggested_name=result.output.suggested_name[:MAX_NAME],
            note=result.output.note[:MAX_NOTE],
        )
