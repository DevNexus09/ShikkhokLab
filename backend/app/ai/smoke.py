"""Checks the live Claude wiring. Run: LLM_MODE=record uv run python -m app.ai.smoke

With LLM_MODE=record the response is saved under fixtures/llm_recordings/smoke/, so later runs in
fake mode replay it for free.
"""

import asyncio

from pydantic import BaseModel

from app.ai.claude import build_client
from app.config import get_settings

QUESTION = "Which is bigger, 1/2 or 1/3? Give a short Bangla reason."


class FractionCheck(BaseModel):
    bigger: str
    reason_bn: str


async def main() -> None:
    settings = get_settings()
    key = settings.anthropic_api_key.get_secret_value() if settings.anthropic_api_key else None
    client = build_client(settings.llm_mode, key)
    result = await client.parse(
        "smoke",
        system="You check Class 7 fraction answers. Reply in the requested JSON shape.",
        messages=[{"role": "user", "content": QUESTION}],
        output_model=FractionCheck,
        effort="low",
        max_tokens=1000,
    )
    print(result.output.model_dump_json(indent=2))  # CLI output
    print(f"cost: ${result.usage.cost_usd:.5f}, latency: {result.usage.latency_ms} ms")


if __name__ == "__main__":
    asyncio.run(main())
