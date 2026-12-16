"""Claude's part of Sathi: the loop of lookups, with Claude's answers written by hand."""

from collections.abc import AsyncIterator
from typing import Any

import pytest
from anthropic.types.beta import BetaMessage
from pydantic import BaseModel

from app.ai.claude import MODEL, AIError, AIRefusal, AIUsage, ClaudeClient
from app.ai.sathi import MAX_ROUNDS, Answer, ClaudeSathi, Looking, Part, Tool, ToolInput, Turn
from app.errors import AppError


class Echo(ToolInput):
    word: str


async def echo(given: Echo) -> str:
    if given.word == "secret":
        raise AppError(404, "not_found", "There is no such word.")
    if given.word == "crash":
        raise RuntimeError("database is down at 10.0.0.1")
    return f"<b>{given.word}</b>"


TOOLS = [Tool("echo", "Says it back.", Echo, echo)]


def say(text: str) -> dict[str, Any]:
    return {"type": "text", "text": text}


def call(name: str, given: object, key: str = "tu_1") -> dict[str, Any]:
    return {"type": "tool_use", "id": key, "name": name, "input": given}


class Claude:
    def __init__(self, *replies: list[dict[str, Any]], stop: str | None = None) -> None:
        self.replies, self.stop = list(replies), stop
        self.sent: list[dict[str, Any]] = []

    async def send(self, feature: str, params: Any, output_model: type[BaseModel]) -> BetaMessage:
        raise AssertionError("Sathi streams")

    async def stream(self, feature: str, params: dict[str, Any]) -> AsyncIterator[Any]:
        self.sent.append(params)
        blocks = self.replies.pop(0)
        for block in blocks:
            if block["type"] == "text":
                yield block["text"]
        used = any(b["type"] == "tool_use" for b in blocks)
        yield BetaMessage.model_validate(
            {
                "id": "msg",
                "type": "message",
                "role": "assistant",
                "model": MODEL,
                "content": blocks,
                "stop_reason": self.stop or ("tool_use" if used else "end_turn"),
                "stop_sequence": None,
                "usage": {"input_tokens": 10, "output_tokens": 5},
            }
        )


async def ask(claude: Claude) -> tuple[list[Part], list[AIUsage]]:
    usage: list[AIUsage] = []

    async def record(used: AIUsage) -> None:
        usage.append(used)

    sathi = ClaudeSathi(ClaudeClient(claude), record)
    return [p async for p in sathi.answer([Turn("user", "Hi")], TOOLS)], usage


def results(claude: Claude) -> list[dict[str, Any]]:
    """The tool results sent in the last request."""
    content: list[dict[str, Any]] = claude.sent[-1]["messages"][-1]["content"]
    return content


async def test_it_looks_things_up_and_then_answers() -> None:
    claude = Claude([say("Let me see."), call("echo", {"word": "half"})], [say("It is half.")])

    parts, usage = await ask(claude)

    assert parts == ["Let me see.", Looking(), "It is half.", Answer("It is half.")]
    assert len(usage) == 2
    first, second = claude.sent
    assert first["system"] == second["system"] and len(first["messages"]) == 1
    assert results(claude) == [
        {
            "type": "tool_result",
            "tool_use_id": "tu_1",
            "content": "<b>half< /b>",
            "is_error": False,
        }
    ]


@pytest.mark.parametrize(
    ("name", "given", "message"),
    [
        ("echo", {"word": "secret"}, "There is no such word."),
        ("echo", {"word": "crash"}, "This could not be looked up right now."),
        ("echo", {"words": 1}, "The input is not valid"),
        ("list_students", {}, "There is no tool called list_students."),
    ],
)
async def test_a_failed_lookup_is_an_error_result(name: str, given: object, message: str) -> None:
    claude = Claude([call(name, given)], [say("I could not look that up.")])

    parts, _ = await ask(claude)

    [result] = results(claude)
    assert result["is_error"] is True and message in result["content"]
    assert "10.0.0.1" not in result["content"]
    assert parts[-1] == Answer("I could not look that up.")


async def test_several_lookups_go_back_in_one_message() -> None:
    claude = Claude(
        [call("echo", {"word": "a"}, "tu_1"), call("echo", {"word": "b"}, "tu_2")], [say("Done.")]
    )

    await ask(claude)

    assert [r["tool_use_id"] for r in results(claude)] == ["tu_1", "tu_2"]


async def test_a_refusal_runs_no_tool() -> None:
    claude = Claude([call("echo", {"word": "half"})], stop="refusal")

    with pytest.raises(AIRefusal):
        await ask(claude)

    assert len(claude.sent) == 1


async def test_it_gives_up_after_too_many_lookups() -> None:
    claude = Claude(*([call("echo", {"word": "again"})] for _ in range(MAX_ROUNDS)))

    with pytest.raises(AIError):
        await ask(claude)
