"""SMS and email. Local and CI write messages to the log; staging and prod send them."""

import logging
from typing import Protocol

import httpx
from pydantic import SecretStr

from app.config import Settings

logger = logging.getLogger(__name__)

TIMEOUT_SECONDS = 10
EMAIL_API_URL = "https://api.resend.com/emails"


class Notifier(Protocol):
    async def sms(self, phone: str, text: str) -> None: ...
    async def email(self, to: str, subject: str, text: str) -> None: ...


class LogNotifier:
    """Development only: the log shows the sign-in code or link."""

    async def sms(self, phone: str, text: str) -> None:
        logger.info("SMS to %s: %s", phone, text)

    async def email(self, to: str, subject: str, text: str) -> None:
        logger.info("Email to %s: %s: %s", to, subject, text)


class HttpNotifier:
    """Runs after the response is sent, so failures are logged; the user can ask for a new code."""

    def __init__(
        self, sms_url: str, sms_key: SecretStr, email_key: SecretStr, email_from: str
    ) -> None:
        self._sms_url = sms_url
        self._sms_key = sms_key
        self._email_key = email_key
        self._email_from = email_from

    async def sms(self, phone: str, text: str) -> None:
        # shortcut: the field names most Bangladeshi gateways use; check them when one is chosen.
        await self._post(
            "sms",
            self._sms_url,
            data={
                "api_key": self._sms_key.get_secret_value(),
                "number": phone.removeprefix("+"),
                "message": text,
            },
        )

    async def email(self, to: str, subject: str, text: str) -> None:
        await self._post(
            "email",
            EMAIL_API_URL,
            json={"from": self._email_from, "to": [to], "subject": subject, "text": text},
            headers={"authorization": f"Bearer {self._email_key.get_secret_value()}"},
        )

    async def _post(
        self,
        kind: str,
        url: str,
        *,
        data: dict[str, str] | None = None,
        json: dict[str, object] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        try:
            async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS) as client:
                res = await client.post(url, data=data, json=json, headers=headers)
                res.raise_for_status()
        except httpx.HTTPError as exc:
            logger.error("%s was not sent: %s", kind, type(exc).__name__)


def notifier_for(settings: Settings) -> Notifier:
    if not settings.is_deployed:
        return LogNotifier()
    # config.py refuses to start a deployed app without these.
    assert settings.sms_gateway_url and settings.sms_gateway_key
    assert settings.email_api_key and settings.email_from
    return HttpNotifier(
        settings.sms_gateway_url,
        settings.sms_gateway_key,
        settings.email_api_key,
        settings.email_from,
    )
