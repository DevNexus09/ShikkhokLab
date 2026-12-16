"""The only module that calls Google: Bangla speech to text, and the students' voices."""

import json
from collections.abc import AsyncIterator, Mapping
from functools import cached_property
from typing import Protocol

from google.api_core.client_options import ClientOptions
from google.api_core.exceptions import GoogleAPIError
from google.auth.exceptions import GoogleAuthError
from google.cloud import speech_v2 as stt
from google.cloud import texttospeech_v1 as tts
from grpc.aio import AioRpcError  # type: ignore[import-untyped]

from app.config import Settings
from app.schemas.base import PersonaId
from app.telemetry import tracer

SAMPLE_RATE = 16_000  # what src/lib/microphone.ts sends: 16-bit mono
STT_REGION = "asia-southeast1"  # next to our servers; chirp_2 knows bn-BD there
STT_MODEL = "chirp_2"
LISTEN_SECONDS, SAY_SECONDS = 70, 6
# US$, list prices for the models above (Dec 2026). Recheck when changing them.
SAY_USD_PER_CHARACTER = 30 / 1_000_000
# Google has no Bangladeshi voices (Dec 2026), only Indian Bangla, and no children's voices.
VOICES: Mapping[PersonaId, str] = {
    "rafi": "bn-IN-Chirp3-HD-Puck",
    "mitu": "bn-IN-Chirp3-HD-Leda",
    "sabbir": "bn-IN-Chirp3-HD-Fenrir",
    "nusrat": "bn-IN-Chirp3-HD-Kore",
    "tanvir": "bn-IN-Chirp3-HD-Achird",
}
PHRASES = (
    "রাফি মিতু সাব্বির নুসরাত তানভীর ভগ্নাংশ লব হর দশমিক অনুপাত অর্ধেক এক-তৃতীয়াংশ "
    "এক-চতুর্থাংশ তিন-চতুর্থাংশ দুই-তৃতীয়াংশ সমান রুটি"
).split()


class SpeechUnavailable(Exception):
    pass


class Speech(Protocol):
    listen_usd_per_second: float

    def listen(self, audio: AsyncIterator[bytes]) -> AsyncIterator[str]:
        """Everything heard so far, again and again as more is said. The last one is final."""
        ...

    async def say(self, persona: PersonaId, text: str) -> bytes:
        """An MP3, or nothing when there is no voice to say it."""
        ...


class GoogleSpeech:
    listen_usd_per_second = 0.016 / 60

    def __init__(self, credentials_json: str) -> None:
        self._account = json.loads(credentials_json)

    # Made on first use: these clients belong to the event loop they are created in.
    @cached_property
    def _stt(self) -> stt.SpeechAsyncClient:
        options = ClientOptions(api_endpoint=f"{STT_REGION}-speech.googleapis.com")
        client: stt.SpeechAsyncClient = stt.SpeechAsyncClient.from_service_account_info(
            self._account, client_options=options
        )
        return client

    @cached_property
    def _tts(self) -> tts.TextToSpeechAsyncClient:
        client: tts.TextToSpeechAsyncClient = tts.TextToSpeechAsyncClient.from_service_account_info(
            self._account
        )
        return client

    async def _requests(
        self, audio: AsyncIterator[bytes]
    ) -> AsyncIterator[stt.StreamingRecognizeRequest]:
        phrases = stt.PhraseSet(phrases=[stt.PhraseSet.Phrase(value=p) for p in PHRASES])
        config = stt.RecognitionConfig(
            explicit_decoding_config=stt.ExplicitDecodingConfig(
                encoding=stt.ExplicitDecodingConfig.AudioEncoding.LINEAR16,
                sample_rate_hertz=SAMPLE_RATE,
                audio_channel_count=1,
            ),
            language_codes=["bn-BD"],
            model=STT_MODEL,
            features=stt.RecognitionFeatures(enable_automatic_punctuation=True),
            adaptation=stt.SpeechAdaptation(
                phrase_sets=[stt.SpeechAdaptation.AdaptationPhraseSet(inline_phrase_set=phrases)]
            ),
        )
        yield stt.StreamingRecognizeRequest(
            recognizer=(
                f"projects/{self._account['project_id']}/locations/{STT_REGION}/recognizers/_"
            ),
            streaming_config=stt.StreamingRecognitionConfig(
                config=config,
                streaming_features=stt.StreamingRecognitionFeatures(interim_results=True),
            ),
        )
        async for chunk in audio:
            yield stt.StreamingRecognizeRequest(audio=chunk)

    async def listen(self, audio: AsyncIterator[bytes]) -> AsyncIterator[str]:
        settled = ""
        try:
            responses = await self._stt.streaming_recognize(
                requests=self._requests(audio), timeout=LISTEN_SECONDS
            )
            async for response in responses:
                guess = ""
                for result in response.results:
                    if not result.alternatives:
                        continue
                    text = result.alternatives[0].transcript.strip()
                    if result.is_final:
                        settled = f"{settled} {text}".strip()
                    else:
                        guess = f"{guess} {text}".strip()
                yield f"{settled} {guess}".strip()
        except (GoogleAPIError, GoogleAuthError, AioRpcError) as exc:
            raise SpeechUnavailable("speech to text failed") from exc

    async def say(self, persona: PersonaId, text: str) -> bytes:
        try:
            with tracer.start_as_current_span("google text to speech", record_exception=False):
                response = await self._tts.synthesize_speech(
                    input=tts.SynthesisInput(text=text),
                    voice=tts.VoiceSelectionParams(language_code="bn-IN", name=VOICES[persona]),
                    audio_config=tts.AudioConfig(audio_encoding=tts.AudioEncoding.MP3),
                    timeout=SAY_SECONDS,
                )
        except (GoogleAPIError, GoogleAuthError, AioRpcError) as exc:
            raise SpeechUnavailable("text to speech failed") from exc
        return response.audio_content


class FakeSpeech:
    """Without Google credentials: "hears" the same sentence every time, and students are silent."""

    listen_usd_per_second = 0.0
    HEARD = "আজ আমরা দেখব, ১/২ আর ১/৩ এর মধ্যে কোনটা বড়?"

    async def listen(self, audio: AsyncIterator[bytes]) -> AsyncIterator[str]:
        words = self.HEARD.split()
        count = 0
        async for _ in audio:
            count = min(count + 1, len(words) - 1)
            yield " ".join(words[:count])
        yield self.HEARD if count else ""

    async def say(self, persona: PersonaId, text: str) -> bytes:
        return b""


def speech_for(settings: Settings) -> Speech:
    key = settings.google_application_credentials_json
    return GoogleSpeech(key.get_secret_value()) if key else FakeSpeech()
