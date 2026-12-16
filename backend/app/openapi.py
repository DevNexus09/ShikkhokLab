"""The OpenAPI spec, adjusted to how responses are really written, and a CLI that prints it.

Run: uv run python -m app.openapi > openapi.json
"""

import json
from typing import Any

from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi

from app.config import Settings


def _drop_null_from_optional(schema: dict[str, Any]) -> None:
    """Optional fields are left out when empty (see app/schemas/base.py), never sent as null.
    So `x?: T | null` in the spec becomes `x?: T`, matching the frontend's types."""
    required = set(schema.get("required", []))
    for name, prop in schema.get("properties", {}).items():
        options = prop.get("anyOf", [])
        if name in required or {"type": "null"} not in options:
            continue
        rest = [o for o in options if o != {"type": "null"}]
        if len(rest) == 1:
            prop.pop("anyOf")
            prop.pop("default", None)
            prop.update(rest[0])


def build_openapi(app: FastAPI) -> dict[str, Any]:
    if app.openapi_schema is None:
        spec = get_openapi(
            title=app.title,
            version=app.version,
            routes=app.routes,
            separate_input_output_schemas=app.separate_input_output_schemas,
        )
        for schema in spec.get("components", {}).get("schemas", {}).values():
            _drop_null_from_optional(schema)
        app.openapi_schema = spec
    return app.openapi_schema


def main() -> None:
    from app.main import create_app  # imported here: app.main installs build_openapi

    settings = Settings(env="ci", database_url="postgresql://unused", _env_file=None)
    print(json.dumps(build_openapi(create_app(settings)), indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
