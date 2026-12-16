from collections.abc import AsyncIterator
from typing import Any

from anthropic.types.beta import BetaMessage


class NoStream:
    """For stand-ins for Claude that only give whole answers."""

    def stream(self, feature: str, params: dict[str, Any]) -> AsyncIterator[str | BetaMessage]:
        raise AssertionError("not expected to stream")
