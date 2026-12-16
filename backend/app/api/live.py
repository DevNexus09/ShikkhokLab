import asyncio
import logging
import time
from collections import deque
from collections.abc import AsyncIterator

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import TypeAdapter, ValidationError

from app.ai.speech import SpeechUnavailable
from app.api.reading import Queue
from app.config import Settings
from app.deps import AppSettings, CurrentUser, Db, User
from app.errors import AppError
from app.repositories import account
from app.schemas.envelope import Envelope
from app.schemas.live import (
    MAX_SAID,
    AudioStart,
    ClientMessage,
    Lesson,
    LiveAddress,
    LiveError,
    NewLesson,
    PartialTranscript,
    Say,
    ServerMessage,
)
from app.services import lessons
from app.services.live_room import LiveRoom, RoomClosed, Tools
from app.telemetry import tracer

logger = logging.getLogger(__name__)
router = APIRouter(tags=["live"])

BAD_MESSAGE, REFUSED, NOT_FOUND, TOO_FAST = 4400, 4403, 4404, 4429
TURNS, PER_SECONDS = 10, 10  # more than anyone can say; a script gets disconnected
BYTES_PER_SECOND = 32_000
MAX_AUDIO_BYTES = 60 * BYTES_PER_SECOND  # a minute at once
MAX_PAUSE_SECONDS = 70  # with the microphone on and no sound arriving
HEARTBEAT_SECONDS = 120
_messages: TypeAdapter[ClientMessage] = TypeAdapter(ClientMessage)


@router.post("/practise/sessions")
async def start(body: NewLesson, db: Db, user: User) -> Envelope[Lesson]:
    return Envelope(data=await lessons.start(db, user, body))


@router.get("/practise/sessions/{session_id}/lesson")
async def lesson(session_id: str, db: Db, user: User) -> Envelope[Lesson]:
    """The lesson's setup, and how far the coach is."""
    return Envelope(data=await lessons.lesson(db, user, session_id))


@router.post("/practise/sessions/{session_id}/connect")
async def connect(
    session_id: str, db: Db, user: User, settings: AppSettings
) -> Envelope[LiveAddress]:
    return Envelope(data=await lessons.address(db, user, settings, session_id))


@router.post("/practise/sessions/{session_id}/end")
async def end(session_id: str, db: Db, user: User, queue: Queue) -> Envelope[Lesson]:
    return Envelope(data=await lessons.end(db, user, queue, session_id))


class _Refused(RoomClosed):
    def __init__(self, code: int, reason: str) -> None:
        super().__init__(reason)
        self.code, self.reason = code, reason


async def _caller(tools: Tools, user_id: str) -> CurrentUser:
    async with tools.database.sessions() as db:
        member = await account.membership(db, user_id)
    if member is None:
        raise _Refused(REFUSED, "Please log in.")
    return CurrentUser(
        id=user_id,
        school_id=member.school_id,
        role=member.role,  # type: ignore[arg-type]  # checked by the database
    )


@router.websocket("/practise/sessions/{session_id}/live")
async def live(
    ws: WebSocket, session_id: str, user: str = "", expires: int = 0, signature: str = ""
) -> None:
    """The lesson itself. Messages: app/schemas/live.py. Close codes: 4400 and up."""
    settings: Settings = ws.app.state.settings
    tools: Tools = ws.app.state.classroom
    await ws.accept()  # first, because a browser cannot see why it was refused before that
    try:
        if ws.headers.get("origin") not in settings.allowed_origins:
            raise _Refused(REFUSED, "This page may not open lessons.")
        if not lessons.address_is_valid(settings, session_id, user, expires, signature):
            raise _Refused(REFUSED, "This address is no longer valid.")
        try:
            room = await LiveRoom.open(tools, await _caller(tools, user), session_id)
        except AppError as exc:
            raise _Refused(NOT_FOUND, exc.message) from exc
        await _Connection(ws, room, tools).run()
    except RoomClosed as exc:
        await ws.close(exc.code, exc.reason)
    except ValidationError:
        await ws.close(BAD_MESSAGE, "That message was not understood.")
    except WebSocketDisconnect:
        return


class _Connection:
    def __init__(self, ws: WebSocket, room: LiveRoom, tools: Tools) -> None:
        self._ws, self._room, self._speech = ws, room, tools.speech
        self._said_at: deque[float] = deque(maxlen=TURNS)

    async def _send(self, message: ServerMessage) -> None:
        await self._ws.send_text(message.model_dump_json(by_alias=True))

    async def run(self) -> None:
        await self._send(self._room.ready())
        heart = asyncio.create_task(self._beat())
        try:
            await self._receive()
        finally:
            heart.cancel()

    async def _beat(self) -> None:
        """A teacher who is thinking is not gone. Closes a connection that may not go on."""
        while True:
            await asyncio.sleep(HEARTBEAT_SECONDS)
            try:
                await self._room.still_here()
            except RoomClosed as exc:
                await self._ws.close(exc.code, exc.reason)
                return
            except Exception:  # e.g. the database is restarting: tried again at the next beat
                logger.exception("a lesson's heartbeat failed")

    async def _receive(self) -> None:
        while True:
            part = await self._next()
            if not isinstance(part, str):
                continue  # sound that came after the sentence was cut off at its limit
            message = _messages.validate_json(part)
            if isinstance(message, Say):
                await self._say(message)
            elif isinstance(message, AudioStart):
                await self._listen()

    async def _next(self) -> str | bytes:
        message = await self._ws.receive()
        if message["type"] == "websocket.disconnect":
            raise WebSocketDisconnect(message.get("code", 1005))
        text: str | None = message.get("text")
        sound: bytes = message.get("bytes") or b""
        return sound if text is None else text

    def _count(self) -> None:
        """Every line, typed or spoken, costs money."""
        now = time.monotonic()
        if len(self._said_at) == TURNS and now - self._said_at[0] < PER_SECONDS:
            raise _Refused(TOO_FAST, "Too many messages at once.")
        self._said_at.append(now)

    async def _say(self, line: Say) -> None:
        self._count()
        await self._room.say(line, self._send)

    async def _listen(self) -> None:
        """One spoken sentence: shows the words as they are heard, then says them to the class."""
        self._count()
        await self._room.still_here()
        if not self._room.speaks:
            await self._error("text_only", "This lesson is in text. Please type what you say.")
            return
        sound: asyncio.Queue[bytes | None] = asyncio.Queue()
        hearing = asyncio.create_task(self._hear(sound))
        size = 0
        try:
            while size <= MAX_AUDIO_BYTES:
                async with asyncio.timeout(MAX_PAUSE_SECONDS):
                    part = await self._next()
                if isinstance(part, str):  # audio_end: the page sends nothing else meanwhile
                    break
                size += len(part)
                sound.put_nowait(part)
            sound.put_nowait(None)
            heard = (await hearing)[:MAX_SAID]
        except (SpeechUnavailable, TimeoutError):
            logger.exception("a spoken sentence could not be heard")
            await self._error(
                "speech_unavailable", "We could not hear that. Try again, or type it."
            )
            return
        finally:
            hearing.cancel()
            await self._room.heard_seconds(size / BYTES_PER_SECOND)
        if heard:
            key = f"voice-{time.time_ns()}"
            await self._say(Say(type="teacher_text", key=key, bn=heard, en=heard))
        else:
            await self._error("nothing_heard", "We did not hear anything. Please try again.")

    async def _hear(self, sound: asyncio.Queue[bytes | None]) -> str:
        async def chunks() -> AsyncIterator[bytes]:
            while (chunk := await sound.get()) is not None:
                yield chunk

        heard = ""
        with tracer.start_as_current_span("speech to text", record_exception=False):
            async for text in self._speech.listen(chunks()):
                if text != heard:
                    heard = text
                    await self._send(PartialTranscript(text=heard))
        return heard

    async def _error(self, code: str, message: str) -> None:
        await self._send(LiveError(code=code, message=message))
