"""Sends made-up input to every route, as three roles, and fails if the server ever breaks (a 500).

It changes data, so give it a database to throw away, migrated and seeded:
ENV=ci DATABASE_URL=... uv run --with schemathesis==4.36.2 python -m tests.fuzz
"""

import sys
import tempfile
from collections import Counter
from typing import Any

import schemathesis  # type: ignore[import-not-found]  # only here, so not in pyproject.toml
from hypothesis import HealthCheck, Phase, given, settings
from starlette.testclient import TestClient

from app.config import Settings
from app.deps import CSRF_COOKIE, CSRF_HEADER
from app.main import create_app

API = "/api/v1"
TRIES_PER_ROUTE = 25
# These never end, sign the caller out, or are not in the deployed app.
SKIP = ("/events", "/auth/logout", "/local-files/{key}")


def main() -> int:
    app = create_app(Settings(env="ci", local_files_dir=tempfile.mkdtemp()))
    broken: list[str] = []
    answers: Counter[int] = Counter()
    with TestClient(app, raise_server_exceptions=False) as client:

        def sign_in(role: str) -> None:
            client.cookies.clear()
            client.post(f"{API}/auth/demo", json={"role": role}).raise_for_status()

        def send(case: Any) -> None:
            given_to = case.as_transport_kwargs()
            headers = {k: v for k, v in given_to["headers"].items() if k.lower() != "cookie"}
            headers[CSRF_HEADER] = client.cookies.get(CSRF_COOKIE) or ""
            res = client.request(
                case.method,
                case.formatted_path,
                params=given_to.get("params"),
                json=given_to.get("json"),
                headers=headers,
            )
            answers[res.status_code] += 1
            if res.status_code == 500:
                broken.append(f"{case.method} {case.formatted_path} {case.body!r}"[:500])

        schema = schemathesis.openapi.from_dict(app.openapi())
        for role in ("teacher", "mentor", "principal"):
            for found in schema.get_all_operations():
                operation = found.ok()
                if operation.path.endswith(SKIP):
                    continue
                sign_in(role)
                settings(
                    max_examples=TRIES_PER_ROUTE,
                    deadline=None,
                    database=None,
                    phases=[Phase.generate],
                    suppress_health_check=list(HealthCheck),
                )(given(case=operation.as_strategy())(lambda case: send(case)))()
    print(dict(answers))  # CLI output
    print("\n".join(broken) or "The server never broke.")
    return 1 if broken or answers[200] < 100 else 0


if __name__ == "__main__":
    sys.exit(main())
