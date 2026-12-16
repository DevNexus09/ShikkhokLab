from pathlib import Path
from typing import Any

import anthropic
import httpx2
import pytest
from anthropic.types.beta import BetaMessage
from pydantic import BaseModel

from app.ai.claude import (
    FALLBACK_BETA,
    MODEL,
    AIInvalidOutput,
    AIRefusal,
    AITruncated,
    AIUnavailable,
    ClaudeClient,
    RecordingTransport,
    ReplayTransport,
)
from tests.stubs import NoStream


class Answer(BaseModel):
    answer: str
    legible: bool


def message(text: str, stop_reason: str = "end_turn", **usage: int) -> BetaMessage:
    return BetaMessage.model_validate(
        {
            "id": "msg_test",
            "type": "message",
            "role": "assistant",
            "model": MODEL,
            "content": [{"type": "text", "text": text}],
            "stop_reason": stop_reason,
            "stop_sequence": None,
            "usage": {"input_tokens": 1000, "output_tokens": 100, **usage},
        }
    )


class StubTransport(NoStream):
    """Returns a fixed message (or raises) and remembers the request it was given."""

    def __init__(self, result: BetaMessage | Exception) -> None:
        self.result = result
        self.params: dict[str, Any] = {}

    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage:
        self.params = params
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


async def ask(transport: Any) -> Any:
    client = ClaudeClient(transport)
    return await client.parse(
        "read_box",
        system="Read the answer.",
        messages=[{"role": "user", "content": "box 1"}],
        output_model=Answer,
        effort="low",
    )


def api_error(cls: type[anthropic.APIStatusError], status: int) -> anthropic.APIStatusError:
    request = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls("error", response=httpx2.Response(status, request=request), body=None)


async def test_valid_answer_is_parsed_and_usage_counted() -> None:
    stub = StubTransport(message('{"answer": "1/2", "legible": true}', cache_read_input_tokens=800))

    result = await ask(stub)

    assert result.output == Answer(answer="1/2", legible=True)
    assert result.usage.feature == "read_box"
    assert result.usage.cache_read_tokens == 800
    assert result.usage.cost_usd == pytest.approx((1000 * 4 + 100 * 20 + 800 * 0.2) / 1e6)


async def test_request_sets_model_effort_cache_and_fallbacks() -> None:
    stub = StubTransport(message('{"answer": "x", "legible": true}'))

    await ask(stub)

    assert stub.params["model"] == "claude-opus-5-5"
    assert stub.params["output_config"] == {"effort": "low"}
    assert stub.params["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert stub.params["betas"] == [FALLBACK_BETA]
    assert stub.params["fallbacks"] == "default"
    assert "temperature" not in stub.params


async def test_refusal_becomes_ai_refusal() -> None:
    with pytest.raises(AIRefusal):
        await ask(StubTransport(message("", stop_reason="refusal")))


async def test_cut_off_answer_becomes_ai_truncated() -> None:
    with pytest.raises(AITruncated):
        await ask(StubTransport(message('{"answer": "1/', stop_reason="max_tokens")))


async def test_answer_not_matching_schema_is_rejected() -> None:
    with pytest.raises(AIInvalidOutput):
        await ask(StubTransport(message('{"answer": 5}')))


@pytest.mark.parametrize(
    "error",
    [
        api_error(anthropic.RateLimitError, 429),
        api_error(anthropic.InternalServerError, 500),
        anthropic.APIConnectionError(request=httpx2.Request("POST", "https://api.anthropic.com")),
    ],
)
async def test_temporary_failures_become_ai_unavailable(error: Exception) -> None:
    with pytest.raises(AIUnavailable):
        await ask(StubTransport(error))


async def test_bad_request_is_not_hidden() -> None:
    with pytest.raises(anthropic.BadRequestError):
        await ask(StubTransport(api_error(anthropic.BadRequestError, 400)))


async def test_recorded_response_replays_for_the_same_request(tmp_path: Path) -> None:
    real = StubTransport(message('{"answer": "০.৫", "legible": false}'))
    recorded = await ask(RecordingTransport(real, root=tmp_path))

    replayed = await ask(ReplayTransport(root=tmp_path))

    assert replayed.output == recorded.output == Answer(answer="০.৫", legible=False)
    assert len(list((tmp_path / "read_box").glob("*.json"))) == 1


async def test_missing_recording_says_how_to_create_it(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match="LLM_MODE=record"):
        await ask(ReplayTransport(root=tmp_path))
