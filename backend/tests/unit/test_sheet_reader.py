"""The real Claude reader, with the API replaced by canned answers."""

import json
from typing import Any

import pytest
from anthropic.types.beta import BetaMessage
from pydantic import BaseModel

from app.ai.claude import AIInvalidOutput, AIUsage, ClaudeClient
from app.ai.sheets import ClaudeSheetReader, Crop
from tests import seed_data
from tests.stubs import NoStream

QUESTIONS = seed_data.tests()[0].questions[:2]
CROPS = [Crop(q, b"plain%d" % q.number, b"enhanced%d" % q.number) for q in QUESTIONS]


class Api(NoStream):
    def __init__(self, *outputs: dict[str, Any]) -> None:
        self.outputs, self.sent = list(outputs), list[dict[str, Any]]()

    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage:
        self.sent.append(params)
        return BetaMessage.model_validate(
            {
                "id": "msg",
                "type": "message",
                "role": "assistant",
                "model": "claude-opus-5-5",
                "stop_reason": "end_turn",
                "stop_sequence": None,
                "content": [{"type": "text", "text": json.dumps(self.outputs.pop(0))}],
                "usage": {"input_tokens": 1000, "output_tokens": 100},
            }
        )


def boxes(*answers: str) -> dict[str, Any]:
    return {
        "boxes": [
            {"number": i + 1, "answer": a, "legible": True, "alternatives": []}
            for i, a in enumerate(answers)
        ]
    }


async def test_each_version_of_the_boxes_is_read_once_and_costs_are_reported() -> None:
    api, usage = Api(boxes("1/3", "2/5"), boxes("1/3", "2/3")), list[AIUsage]()

    async def record(u: AIUsage) -> None:
        usage.append(u)

    first, second = await ClaudeSheetReader(ClaudeClient(api), record).read(7, CROPS)

    assert [first[2].answer, second[2].answer] == ["2/5", "2/3"]
    assert [u.feature for u in usage] == ["read_box.v1"] * 2
    assert all(u.cost_usd == pytest.approx(0.006) for u in usage)
    images = [
        [c["source"]["data"] for c in p["messages"][0]["content"] if c["type"] == "image"]
        for p in api.sent
    ]
    assert len(images[0]) == len(images[1]) == 2 and images[0] != images[1]


async def test_the_reader_is_not_told_the_answer_or_the_student() -> None:
    api = Api(boxes("1/3", "2/5"), boxes("1/3", "2/5"))

    async def ignore(_: AIUsage) -> None: ...

    await ClaudeSheetReader(ClaudeClient(api), ignore).read(7, CROPS)

    said = " ".join(c["text"] for c in api.sent[0]["messages"][0]["content"] if c["type"] == "text")
    assert "5/6" not in said and "2/5" not in said  # question 2's right and predicted answers
    assert "roll" not in said.lower()


async def test_a_missing_box_is_an_error_not_a_blank() -> None:
    api = Api(boxes("1/3"), boxes("1/3", "2/5"))

    async def ignore(_: AIUsage) -> None: ...

    with pytest.raises(AIInvalidOutput):
        await ClaudeSheetReader(ClaudeClient(api), ignore).read(7, CROPS)
