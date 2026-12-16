"""The only module that calls the Anthropic API. AI features all go through ClaudeClient: `parse`
for one checked answer, `chat` for a streamed one that may use tools."""

import hashlib
import json
import logging
import time
from collections.abc import AsyncIterator, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal, Protocol

import anthropic
from anthropic.types.beta import BetaMessage, BetaMessageParam
from pydantic import BaseModel, ValidationError

logger = logging.getLogger(__name__)

MODEL = "claude-opus-5-5"
FALLBACK_BETA = "server-side-fallback-2026-07-01"
DEFAULT_MAX_TOKENS = 16000
RECORDINGS_DIR = Path(__file__).resolve().parents[2] / "fixtures" / "llm_recordings"

# US$ per million tokens for MODEL (list prices, Nov 2026). Recheck when changing MODEL.
PRICE_INPUT, PRICE_OUTPUT, PRICE_CACHE_READ, PRICE_CACHE_WRITE = 4.0, 20.0, 0.2, 5.0

Effort = Literal["low", "medium", "high", "xhigh", "max"]


class AIError(Exception):
    """An AI call that could not give a usable answer. `user_message` is safe to show."""

    user_message = "The assistant could not finish this. Please try again."


class AIRefusal(AIError):
    user_message = "The assistant could not help with this request."


class AITruncated(AIError):
    pass


class AIInvalidOutput(AIError):
    pass


class AIUnavailable(AIError):
    user_message = "The assistant is busy right now. Please try again in a minute."


@dataclass(frozen=True)
class AIUsage:
    feature: str
    model: str
    input_tokens: int
    output_tokens: int
    cache_read_tokens: int
    cache_write_tokens: int
    stop_reason: str | None
    latency_ms: int

    @property
    def cost_usd(self) -> float:
        return (
            self.input_tokens * PRICE_INPUT
            + self.output_tokens * PRICE_OUTPUT
            + self.cache_read_tokens * PRICE_CACHE_READ
            + self.cache_write_tokens * PRICE_CACHE_WRITE
        ) / 1_000_000


@dataclass(frozen=True)
class AIResult[T]:
    output: T
    usage: AIUsage


class Transport(Protocol):
    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage: ...

    def stream(self, feature: str, params: dict[str, Any]) -> AsyncIterator[str | BetaMessage]:
        """The text as it is written, then the whole message."""
        ...


class AnthropicTransport:
    """Real API calls. The SDK already retries 429/5xx twice with backoff."""

    def __init__(self, api_key: str) -> None:
        self._client = anthropic.AsyncAnthropic(api_key=api_key)

    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage:
        return await self._client.beta.messages.parse(**params, output_format=output_model)

    async def stream(
        self, feature: str, params: dict[str, Any]
    ) -> AsyncIterator[str | BetaMessage]:
        async with self._client.beta.messages.stream(**params) as stream:
            async for text in stream.text_stream:
                yield text
            yield await stream.get_final_message()


def _plain(value: object) -> object:
    """Earlier answers are sent back as the SDK's own objects."""
    if isinstance(value, BaseModel):
        return value.model_dump(mode="json")
    raise TypeError(f"cannot record {type(value)}")


def recording_key(params: dict[str, Any], output_model: type[BaseModel] | None = None) -> str:
    request = (
        {**params, "output_schema": output_model.model_json_schema()} if output_model else params
    )
    canonical = json.dumps(request, sort_keys=True, ensure_ascii=False, default=_plain)
    return hashlib.sha256(canonical.encode()).hexdigest()[:24]


def recording_path(root: Path, feature: str, key: str) -> Path:
    return root / feature / f"{key}.json"


class ReplayTransport:
    """Tests and local dev: returns a response recorded earlier for exactly the same request."""

    def __init__(self, root: Path = RECORDINGS_DIR) -> None:
        self._root = root

    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage:
        return self._read(feature, recording_key(params, output_model))

    async def stream(
        self, feature: str, params: dict[str, Any]
    ) -> AsyncIterator[str | BetaMessage]:
        message = self._read(feature, recording_key(params))
        for block in message.content:
            if block.type == "text":
                yield block.text
        yield message

    def _read(self, feature: str, key: str) -> BetaMessage:
        path = recording_path(self._root, feature, key)
        if not path.exists():
            raise FileNotFoundError(
                f"No recorded response for '{feature}' at {path}. "
                "Run once with LLM_MODE=record and a real API key to create it."
            )
        return BetaMessage.model_validate_json(path.read_text(encoding="utf-8"))


class RecordingTransport:
    """Calls the real API and saves each response so ReplayTransport can return it later."""

    def __init__(self, real: Transport, root: Path = RECORDINGS_DIR) -> None:
        self._real = real
        self._root = root

    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage:
        message = await self._real.send(feature, params, output_model)
        self._save(feature, recording_key(params, output_model), message)
        return message

    async def stream(
        self, feature: str, params: dict[str, Any]
    ) -> AsyncIterator[str | BetaMessage]:
        key = recording_key(params)
        async for part in self._real.stream(feature, params):
            if isinstance(part, BetaMessage):
                self._save(feature, key, part)
            yield part

    def _save(self, feature: str, key: str, message: BetaMessage) -> None:
        path = recording_path(self._root, feature, key)
        path.parent.mkdir(parents=True, exist_ok=True)
        # Save as a plain BetaMessage: replay must not depend on the parse helper's subclass.
        plain = BetaMessage.model_validate(message.model_dump(exclude={"parsed_output"}))
        path.write_text(plain.model_dump_json(indent=2), encoding="utf-8")


class ClaudeClient:
    def __init__(self, transport: Transport) -> None:
        self._transport = transport

    async def parse[T: BaseModel](
        self,
        feature: str,
        *,
        system: str,
        messages: list[BetaMessageParam],
        output_model: type[T],
        effort: Effort,
        max_tokens: int = DEFAULT_MAX_TOKENS,
    ) -> AIResult[T]:
        """One structured-output call. `system` must stay stable between calls so it is cached."""
        params = _params(system, messages, effort, max_tokens)
        started = time.perf_counter()
        with _api_errors():
            message = await self._transport.send(feature, params, output_model)
        usage = _usage(feature, message, started)
        return AIResult(output=_read_output(message, output_model), usage=usage)

    async def chat(
        self,
        feature: str,
        *,
        system: str,
        messages: list[BetaMessageParam],
        tools: list[dict[str, Any]],
        effort: Effort,
        max_tokens: int = DEFAULT_MAX_TOKENS,
    ) -> AsyncIterator[str | AIResult[BetaMessage]]:
        """The text as it is written, then the whole message, whose tool calls the caller runs."""
        # A copy: the caller goes on adding to its list of messages.
        params = {**_params(system, [*messages], effort, max_tokens), "tools": tools}
        started = time.perf_counter()
        with _api_errors():
            async for part in self._transport.stream(feature, params):
                if isinstance(part, str):
                    yield part
                else:
                    usage = _usage(feature, part, started)
                    _refuse_unfinished(part)
                    yield AIResult(output=part, usage=usage)


def _params(
    system: str, messages: list[BetaMessageParam], effort: Effort, max_tokens: int
) -> dict[str, Any]:
    return {
        "model": MODEL,
        "max_tokens": max_tokens,
        "system": [{"type": "text", "text": system, "cache_control": {"type": "ephemeral"}}],
        "messages": messages,
        "output_config": {"effort": effort},
        "betas": [FALLBACK_BETA],
        "fallbacks": "default",
    }


@contextmanager
def _api_errors() -> Iterator[None]:
    try:
        yield
    except anthropic.RateLimitError as exc:
        raise AIUnavailable("rate limited") from exc
    except anthropic.APIConnectionError as exc:
        raise AIUnavailable("could not reach the API") from exc
    except anthropic.APIStatusError as exc:
        if exc.status_code >= 500:
            raise AIUnavailable(f"API error {exc.status_code}") from exc
        raise  # a 4xx here is a bug in our request: let it surface as a 500 and be logged


def _usage(feature: str, message: BetaMessage, started: float) -> AIUsage:
    u = message.usage
    usage = AIUsage(
        feature=feature,
        model=message.model,
        input_tokens=u.input_tokens,
        output_tokens=u.output_tokens,
        cache_read_tokens=u.cache_read_input_tokens or 0,
        cache_write_tokens=u.cache_creation_input_tokens or 0,
        stop_reason=message.stop_reason,
        latency_ms=round((time.perf_counter() - started) * 1000),
    )
    logger.info("ai call %s", json.dumps(usage.__dict__ | {"cost_usd": usage.cost_usd}))
    return usage


def _refuse_unfinished(message: BetaMessage) -> None:
    if message.stop_reason == "refusal":
        category = message.stop_details.category if message.stop_details else None
        raise AIRefusal(f"refused (category: {category})")
    if message.stop_reason == "max_tokens":
        raise AITruncated("the answer was cut off at max_tokens")


def _read_output[T: BaseModel](message: BetaMessage, output_model: type[T]) -> T:
    _refuse_unfinished(message)
    text = next((block.text for block in message.content if block.type == "text"), None)
    if text is None:
        raise AIInvalidOutput("the response had no text block")
    try:
        return output_model.model_validate_json(text)
    except ValidationError as exc:
        raise AIInvalidOutput("the response did not match the schema") from exc


def build_client(llm_mode: Literal["real", "fake", "record"], api_key: str | None) -> ClaudeClient:
    if llm_mode == "fake":
        return ClaudeClient(ReplayTransport())
    if api_key is None:
        raise ValueError("an API key is required for real or record mode")
    real = AnthropicTransport(api_key)
    return ClaudeClient(RecordingTransport(real) if llm_mode == "record" else real)
