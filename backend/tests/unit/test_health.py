from httpx import AsyncClient


async def test_health_reports_ok_and_version(client: AsyncClient) -> None:
    res = await client.get("/api/v1/health")

    assert res.status_code == 200
    assert res.json() == {"data": {"status": "ok", "version": "test-1"}}


async def test_every_response_carries_a_request_id(client: AsyncClient) -> None:
    res = await client.get("/api/v1/health")

    assert len(res.headers["x-request-id"]) == 32


async def test_request_id_from_caller_is_kept(client: AsyncClient) -> None:
    res = await client.get("/api/v1/health", headers={"x-request-id": "abc-123"})

    assert res.headers["x-request-id"] == "abc-123"


async def test_ready_returns_503_when_database_is_down(client: AsyncClient) -> None:
    res = await client.get("/api/v1/ready")

    assert res.status_code == 503
    assert res.json() == {
        "error": {"code": "not_ready", "message": "The database is not reachable."}
    }
