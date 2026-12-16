"""Shikkhok Sathi for real schools (contract A7): Claude answers from tools that look things up in
the caller's own school. It sees counts and class names, never who a student is."""

import logging
from collections.abc import AsyncIterator, Awaitable, Callable, Sequence
from dataclasses import dataclass
from typing import Any, Literal, Protocol

from anthropic.types.beta import BetaMessage, BetaMessageParam
from pydantic import BaseModel, ConfigDict, ValidationError

from app.ai.claude import AIInvalidOutput, ClaudeClient
from app.ai.sheets import OnUsage, as_data, prompt_text
from app.errors import AppError

logger = logging.getLogger(__name__)

PROMPT = "sathi.v1"
MAX_ROUNDS = 6
MAX_TOKENS = 8000


class ToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")


class NoInput(ToolInput):
    pass


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    input: type[ToolInput]
    run: Callable[[Any], Awaitable[str]]


@dataclass(frozen=True)
class Turn:
    role: Literal["user", "assistant"]
    text: str


@dataclass(frozen=True)
class Looking:
    """It is looking something up; what it said before that is not the answer."""


@dataclass(frozen=True)
class Answer:
    text: str


Part = str | Looking | Answer


class Assistant(Protocol):
    def answer(self, turns: Sequence[Turn], tools: Sequence[Tool]) -> AsyncIterator[Part]: ...


async def run_tool(tools: Sequence[Tool], name: str, given: object) -> tuple[str, bool]:
    """The tool's result, and whether it is an error. A tool the caller's role does not have does
    not exist here, whatever the model asks for."""
    tool = next((t for t in tools if t.name == name), None)
    if tool is None:
        return f"There is no tool called {name}.", True
    try:
        return as_data(await tool.run(tool.input.model_validate(given))), False
    except ValidationError as exc:
        wrong = ", ".join(f"{e['loc']}: {e['msg']}" for e in exc.errors())
        return f"The input is not valid: {wrong}", True
    except AppError as exc:
        return exc.message, True
    except Exception:
        logger.exception("sathi tool %s failed", name)
        return "This could not be looked up right now.", True


def _message(turn: Turn) -> BetaMessageParam:
    if turn.role == "user":
        return {"role": "user", "content": turn.text}
    return {"role": "assistant", "content": turn.text}


def _text(message: BetaMessage) -> str:
    """What was said, without what a model said before another one took over from it."""
    said: list[str] = []
    for block in message.content:
        if block.type == "fallback":
            said = []
        elif block.type == "text":
            said.append(block.text)
    return "".join(said).strip()


class ClaudeSathi:
    def __init__(self, client: ClaudeClient, on_usage: OnUsage) -> None:
        self._client = client
        self._on_usage = on_usage

    async def answer(self, turns: Sequence[Turn], tools: Sequence[Tool]) -> AsyncIterator[Part]:
        messages: list[BetaMessageParam] = [_message(t) for t in turns]
        described: list[dict[str, Any]] = [
            {
                "name": t.name,
                "description": t.description,
                "input_schema": t.input.model_json_schema(),
                "eager_input_streaming": True,
            }
            for t in tools
        ]
        for _ in range(MAX_ROUNDS):
            message: BetaMessage | None = None
            async for part in self._client.chat(
                PROMPT,
                system=prompt_text(PROMPT),
                messages=messages,
                tools=described,
                effort="medium",
                max_tokens=MAX_TOKENS,
            ):
                if isinstance(part, str):
                    yield part
                else:
                    message = part.output
                    await self._on_usage(part.usage)
            if message is None:
                raise AIInvalidOutput("the stream ended without a message")
            calls = [b for b in message.content if b.type == "tool_use"]
            if not calls:
                if not (text := _text(message)):
                    raise AIInvalidOutput("the answer was empty")
                yield Answer(text)
                return
            yield Looking()
            results: list[Any] = []
            for call in calls:
                result, failed = await run_tool(tools, call.name, call.input)
                results.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": call.id,
                        "content": result,
                        "is_error": failed,
                    }
                )
            messages += [
                {"role": "assistant", "content": message.content},
                {"role": "user", "content": results},
            ]
        raise AIInvalidOutput(f"no answer after {MAX_ROUNDS} rounds of lookups")
