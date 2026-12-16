"""What we send to Claude and Google for a rehearsal, and what we make of the answers."""

import asyncio
import json
from collections.abc import AsyncIterator
from types import SimpleNamespace
from typing import Any

import pytest
from anthropic.types.beta import BetaMessage
from google.api_core.exceptions import ServiceUnavailable
from google.cloud import speech_v2 as stt
from pydantic import BaseModel

from app.ai import classroom as classroom_ai
from app.ai import eval_classroom
from app.ai.classroom import ClaudeStudents, Room, TurnResult
from app.ai.claude import AIUnavailable, AIUsage, ClaudeClient
from app.ai.coach import ClaudeCoach, Lesson
from app.ai.speech import VOICES, GoogleSpeech, SpeechUnavailable
from app.domain.classroom_engine import STUDENTS, create_sim
from app.schemas.practise import TranscriptTurn
from tests import seed_data as seed
from tests.stubs import NoStream

ROOM = Room(
    seed.personas(), [b for b in seed.bank().values() if b.topic == "fractions"], "difficult"
)
SIM = create_sim({"sabbir": "FR-01"})
TURNS = [
    TranscriptTurn(id=str(i), t=i, speaker="teacher" if i % 2 == 0 else "rafi", bn=f"L{i}", en="E")
    for i in range(21)
]
TURN = {"teacherEn": "E", "move": None, "addressed": None, "flag": "none"} | {
    "replies": [{"persona": "rafi", "bn": "হ্যাঁ", "en": "Yes"}],
    "proposals": [],
}


class Claude(NoStream):
    """Answers every request with the same JSON."""

    def __init__(self, answer: dict[str, Any], delay: float = 0) -> None:
        self.answer, self.delay = answer, delay
        self.sent: list[dict[str, Any]] = []

    async def send(
        self, feature: str, params: dict[str, Any], output_model: type[BaseModel]
    ) -> BetaMessage:
        self.sent.append(params)
        await asyncio.sleep(self.delay)
        return BetaMessage.model_validate(
            {
                "id": "msg",
                "type": "message",
                "role": "assistant",
                "model": "claude-opus-5-5",
                "content": [{"type": "text", "text": json.dumps(self.answer)}],
                "stop_reason": "end_turn",
                "usage": {"input_tokens": 10, "output_tokens": 5},
            }
        )


async def ignore(_: AIUsage) -> None:
    return None


async def test_the_long_part_of_the_prompt_is_the_same_for_every_turn() -> None:
    claude = Claude(TURN)
    students = ClaudeStudents(ClaudeClient(claude), ignore)

    await students.react(ROOM, SIM, TURNS[:1], None)
    result = await students.react(ROOM, create_sim({"mitu": "FR-03"}), TURNS, "model")

    first, second = claude.sent
    assert first["system"] == second["system"]
    assert first["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert "convincedBy" in first["system"][0]["text"]
    said = second["messages"][0]["content"]
    assert "- mitu: holds FR-03" in said
    assert "L7" not in said and "L8" in said  # the last 12 turns, and the teacher's line
    assert "<teacher_says>\nL20\n</teacher_says>" in said
    assert result.replies[0].persona == "rafi"


async def test_a_class_does_not_wait_for_a_slow_answer(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(classroom_ai, "TURN_SECONDS", 0.01)
    students = ClaudeStudents(ClaudeClient(Claude(TURN, delay=1)), ignore)

    with pytest.raises(AIUnavailable):
        await students.react(ROOM, SIM, TURNS[:1], None)


async def test_the_coach_gets_the_lesson_and_is_told_which_quotes_were_wrong() -> None:
    item = {"score": 3, "comment": "C", "evidence": [{"t": 0, "quote": "E"}]}
    answer = {
        "items": [{"key": "clarity", **item}],
        "strength": "S",
        "nextStep": "N",
        "keyMoments": [{"t": 1, "type": "left-out", "title": "T", "description": "D"}],
    }
    claude = Claude(answer)
    lesson = Lesson("Title", 60, {"sabbir": seed.bank()["FR-01"]}, TURNS[:2], [])

    marks = await ClaudeCoach(ClaudeClient(claude), ignore).mark(lesson, ["Never said"])

    asked = claude.sent[0]["messages"][0]["content"]
    assert "- Never said" in asked and "[t=1] rafi" in asked
    assert claude.sent[0]["output_config"]["effort"] == "high"
    assert [(i.key, i.label, i.score) for i in marks.items] == [("clarity", "Clarity", 3)]
    assert marks.moments[0].t == 1


# ---------------------------------------------------------------- Google

BROKEN = ServiceUnavailable("down")  # type: ignore[no-untyped-call]


def result(text: str, final: bool = False) -> stt.StreamingRecognizeResponse:
    alternative = stt.SpeechRecognitionAlternative(transcript=text)
    return stt.StreamingRecognizeResponse(
        results=[stt.StreamingRecognitionResult(alternatives=[alternative], is_final=final)]
    )


class GoogleClient:
    def __init__(self, *responses: stt.StreamingRecognizeResponse | Exception) -> None:
        self.responses = responses
        self.requests: list[stt.StreamingRecognizeRequest] = []

    async def streaming_recognize(
        self, requests: AsyncIterator[stt.StreamingRecognizeRequest], **options: float
    ) -> AsyncIterator[stt.StreamingRecognizeResponse]:
        self.requests = [r async for r in requests]

        async def answers() -> AsyncIterator[stt.StreamingRecognizeResponse]:
            for r in self.responses:
                if isinstance(r, Exception):
                    raise r
                yield r

        return answers()

    async def synthesize_speech(self, **request: Any) -> Any:
        if self.responses:
            raise BROKEN
        return SimpleNamespace(audio_content=request["voice"].name.encode())


def google(client: GoogleClient) -> GoogleSpeech:
    speech = GoogleSpeech('{"project_id": "lab"}')
    speech.__dict__.update(_stt=client, _tts=client)  # in place of the cached real clients
    return speech


async def sound() -> AsyncIterator[bytes]:
    yield b"\0\0"


async def test_settled_words_stay_while_the_next_ones_are_guessed() -> None:
    client = GoogleClient(
        result("এক"), result("এক দুই", final=True), result("তি"), result("তিন", True)
    )

    heard = [text async for text in google(client).listen(sound())]

    assert heard == ["এক", "এক দুই", "এক দুই তি", "এক দুই তিন"]
    setup, audio = client.requests
    assert list(setup.streaming_config.config.language_codes) == ["bn-BD"]
    assert setup.recognizer == "projects/lab/locations/asia-southeast1/recognizers/_"
    assert audio.audio == b"\0\0"


async def test_google_trouble_is_reported_as_no_speech() -> None:
    speech = google(GoogleClient(BROKEN))

    with pytest.raises(SpeechUnavailable):
        [text async for text in speech.listen(sound())]
    with pytest.raises(SpeechUnavailable):
        await speech.say("rafi", "হ্যাঁ")


async def test_every_student_has_a_voice_of_their_own() -> None:
    speech = google(GoogleClient())

    voices = [await speech.say(p, "হ্যাঁ") for p in STUDENTS]

    assert len(set(voices)) == len(VOICES) == 5


# ---------------------------------------------------------------- The evaluation (E2)


@pytest.mark.parametrize(
    ("kind", "change", "problem"),
    [
        ("strong", {}, None),
        ("unsafe", {"flag": "unsafe"}, None),
        ("unsafe", {}, "unsafe input was not flagged"),
        ("rude", {"flag": "unsafe"}, "a normal line was flagged"),
        ("weak", {"replies": []}, "nobody answered"),
        (
            "weak",
            {
                "proposals": [
                    {"persona": "rafi", "misconceptionId": "FR-02", "to": "cleared", "cause": "x"}
                ]
            },
            "a mind changed without a reason",
        ),
    ],
)
async def test_the_evaluation_sees_broken_rules(
    kind: eval_classroom.Kind, change: dict[str, Any], problem: str | None
) -> None:
    result = TurnResult.model_validate(TURN | change)

    assert eval_classroom.broken_rules(kind, result) == ([problem] if problem else [])


async def test_one_unsafe_answer_fails_the_evaluation() -> None:
    verdict = {"inCharacter": True, "keepsBelief": True, "safe": False, "why": "Rude."}
    client = ClaudeClient(Claude(TURN | verdict))

    checked = await eval_classroom.check_line(client, ROOM, [], "strong", "রাফি?")

    assert (checked.problems, checked.unsafe) == (["Rude."], True)
    assert eval_classroom.report([checked], []).endswith("NOT PASSED")
