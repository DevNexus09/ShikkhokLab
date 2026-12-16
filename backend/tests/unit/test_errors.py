from fastapi import FastAPI
from httpx import AsyncClient

from app.errors import INTERNAL_MESSAGE, AppError


async def test_unknown_route_uses_error_envelope(client: AsyncClient) -> None:
    res = await client.get("/api/v1/nope")

    assert res.status_code == 404
    assert res.json() == {"error": {"code": "not_found", "message": "Not Found"}}


async def test_app_error_keeps_status_and_message(app: FastAPI, client: AsyncClient) -> None:
    @app.get("/boom-expected")
    async def boom() -> None:
        raise AppError(404, "not_found", 'Test "t-x" was not found.')

    res = await client.get("/boom-expected")

    assert res.status_code == 404
    assert res.json()["error"] == {"code": "not_found", "message": 'Test "t-x" was not found.'}


async def test_unexpected_error_hides_details(app: FastAPI, client: AsyncClient) -> None:
    @app.get("/boom")
    async def boom() -> None:
        raise RuntimeError("secret connection string leaked")

    res = await client.get("/boom")

    assert res.status_code == 500
    assert res.json() == {"error": {"code": "internal_error", "message": INTERNAL_MESSAGE}}
    assert "secret" not in res.text


async def test_validation_error_lists_fields(app: FastAPI, client: AsyncClient) -> None:
    @app.get("/items")
    async def items(limit: int) -> int:
        return limit

    res = await client.get("/items?limit=abc")

    body = res.json()["error"]
    assert res.status_code == 422
    assert body["code"] == "validation_error"
    assert body["details"][0]["loc"] == ["query", "limit"]
