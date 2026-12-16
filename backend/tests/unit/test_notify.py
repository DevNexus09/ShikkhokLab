import logging

import httpx
import pytest
from pydantic import SecretStr

from app.services.notify import HttpNotifier


def notifier() -> HttpNotifier:
    return HttpNotifier(
        "https://sms.invalid/send", SecretStr("sms-key"), SecretStr("mail-key"), "lab@example.com"
    )


@pytest.fixture
def sent(monkeypatch: pytest.MonkeyPatch) -> list[httpx.Request]:
    requests: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(500 if b"fail" in request.content else 200)

    real = httpx.AsyncClient
    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(answer), **kw)
    )
    return requests


async def test_sms_and_email_reach_their_providers(sent: list[httpx.Request]) -> None:
    await notifier().sms("+8801712345678", "Code 123456")
    await notifier().email("a@b.bd", "Hello", "Text")

    assert [str(r.url) for r in sent] == [
        "https://sms.invalid/send",
        "https://api.resend.com/emails",
    ]
    assert b"number=8801712345678" in sent[0].content
    assert sent[1].headers["authorization"] == "Bearer mail-key"


async def test_failure_is_logged_without_the_code(
    sent: list[httpx.Request], caplog: pytest.LogCaptureFixture
) -> None:
    with caplog.at_level(logging.ERROR):
        await notifier().sms("+8801712345678", "fail 123456")

    assert "sms was not sent" in caplog.text
    assert "123456" not in caplog.text
