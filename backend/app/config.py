from functools import lru_cache
from typing import Literal, Self

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

Env = Literal["local", "ci", "staging", "prod"]
LlmMode = Literal["real", "fake", "record"]

DEV_SESSION_SECRET = "local-development-only-not-a-secret"  # noqa: S105  # refused when deployed
MIN_SECRET_LENGTH = 32


class Settings(BaseSettings):
    """Read from env vars (and backend/.env locally). A missing required value stops startup."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    env: Env  # no default: a deploy that forgets it must not start with local rules
    app_version: str = "dev"
    database_url: str
    allowed_origins: list[str] = ["http://localhost:5173"]
    llm_mode: LlmMode = "fake"
    anthropic_api_key: SecretStr | None = None
    # A service account for speech to text and the students' voices. Without it voices are pretend.
    google_application_credentials_json: SecretStr | None = None
    # Where browsers open live lessons, e.g. wss://shikkhok-api.fly.dev. Empty: the web app's own
    # address (Vercel cannot pass WebSockets on).
    live_url: str = ""
    # Signs CSRF tokens and SMS codes, and makes our staff's authenticator secrets. Changing it
    # signs nobody out but voids open codes, and staff need `add-admin` again (services/staff.py).
    session_secret: SecretStr = SecretStr(DEV_SESSION_SECRET)
    # Where the web app lives; used in emailed links.
    web_url: str = "http://localhost:5173"
    sms_gateway_url: str | None = None
    sms_gateway_key: SecretStr | None = None
    email_api_key: SecretStr | None = None
    email_from: str | None = None
    # Photos: R2 when deployed, a local folder otherwise.
    r2_account_id: str | None = None
    r2_access_key_id: str | None = None
    r2_secret_access_key: SecretStr | None = None
    r2_bucket: str | None = None
    local_files_dir: str = ".local-files"
    # Error reports, and traces and metrics. Empty: none are sent. The second also needs
    # OTEL_EXPORTER_OTLP_HEADERS with its sign-in, which the OpenTelemetry library reads itself.
    sentry_dsn: SecretStr | None = None
    otel_exporter_otlp_endpoint: str | None = None
    demo_school_id: str = "school-demo"

    @property
    def is_deployed(self) -> bool:
        """Reachable from the internet: real secrets, secure cookies, no demo sign-in."""
        return self.env in ("staging", "prod")

    @model_validator(mode="after")
    def _check_secrets(self) -> Self:
        if self.llm_mode in ("real", "record") and self.anthropic_api_key is None:
            raise ValueError("ANTHROPIC_API_KEY is required when LLM_MODE is real or record")
        if not self.is_deployed:
            return self
        if self.llm_mode != "real":
            raise ValueError("LLM_MODE must be real in staging and prod")
        if len(self.session_secret.get_secret_value()) < MIN_SECRET_LENGTH or (
            self.session_secret.get_secret_value() == DEV_SESSION_SECRET
        ):
            raise ValueError("SESSION_SECRET must be a random value of 32 or more characters")
        if any(not o.startswith("https://") for o in self.allowed_origins):
            raise ValueError("ALLOWED_ORIGINS must be https addresses in staging and prod")
        for name in (
            "google_application_credentials_json",
            "live_url",
            "sms_gateway_url",
            "sms_gateway_key",
            "email_api_key",
            "email_from",
            "r2_account_id",
            "r2_access_key_id",
            "r2_secret_access_key",
            "r2_bucket",
            "sentry_dsn",
            "otel_exporter_otlp_endpoint",
        ):
            if not getattr(self, name):
                raise ValueError(f"{name.upper()} is required in staging and prod")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()  # values come from the environment
