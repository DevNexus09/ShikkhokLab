from typing import Any

import pytest
from pydantic import ValidationError

from app.config import Settings


def make(**values: Any) -> Settings:
    return Settings(_env_file=None, **{"env": "local", **values})


def test_missing_database_url_stops_startup(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(ValidationError, match="database_url"):
        make()


def test_real_llm_mode_needs_an_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)

    with pytest.raises(ValidationError, match="ANTHROPIC_API_KEY is required"):
        make(database_url="postgresql://x", llm_mode="real")


def test_production_cannot_run_with_fake_llm() -> None:
    with pytest.raises(ValidationError, match="LLM_MODE must be real"):
        make(database_url="postgresql://x", env="prod", llm_mode="fake")


def test_allowed_origins_read_from_json_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ALLOWED_ORIGINS", '["https://a.example", "https://b.example"]')

    settings = make(database_url="postgresql://x")

    assert settings.allowed_origins == ["https://a.example", "https://b.example"]


DEPLOYED: dict[str, Any] = {
    "database_url": "postgresql://x",
    "env": "staging",
    "llm_mode": "real",
    "anthropic_api_key": "k",
    "session_secret": "s" * 32,
    "google_application_credentials_json": "{}",
    "live_url": "wss://api.invalid",
    "sms_gateway_url": "https://sms.invalid",
    "sms_gateway_key": "k",
    "email_api_key": "k",
    "email_from": "lab@example.com",
    "r2_account_id": "a",
    "r2_access_key_id": "k",
    "r2_secret_access_key": "s",
    "r2_bucket": "b",
    "sentry_dsn": "https://k@sentry.invalid/1",
    "otel_exporter_otlp_endpoint": "https://otel.invalid",
    "allowed_origins": ["https://lab.example"],
}


def test_a_complete_deployed_config_is_accepted() -> None:
    assert make(**DEPLOYED).is_deployed


@pytest.mark.parametrize(
    "name",
    [
        "session_secret",
        "google_application_credentials_json",
        "live_url",
        "sms_gateway_url",
        "sms_gateway_key",
        "email_api_key",
        "email_from",
        "r2_bucket",
        "sentry_dsn",
        "otel_exporter_otlp_endpoint",
    ],
)
def test_deployed_app_names_the_missing_secret(name: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(name.upper(), raising=False)

    with pytest.raises(ValidationError, match=name.upper()):
        make(**{k: v for k, v in DEPLOYED.items() if k != name})


def test_env_must_be_set(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ENV", raising=False)

    with pytest.raises(ValidationError, match="env"):
        Settings(_env_file=None, database_url="postgresql://x")


def test_deployed_app_refuses_open_origins() -> None:
    with pytest.raises(ValidationError, match="ALLOWED_ORIGINS"):
        make(**{**DEPLOYED, "allowed_origins": ["*"]})
