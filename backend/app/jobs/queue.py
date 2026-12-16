"""The background job queue: procrastinate, which keeps its jobs in our own Postgres.

Its tables live in their own database schema, so Alembic and the models never see them.
DATABASE_URL must be a direct connection (not Neon's pooled one) for the worker.
"""

from procrastinate import App, PsycopgConnector
from procrastinate.exceptions import AlreadyEnqueued
from procrastinate.schema import SchemaManager
from sqlalchemy.ext.asyncio import AsyncConnection

from app.config import Settings

SCHEMA = "procrastinate"
PROCESS_SHEETS = "process_sheets"
SCORE_SESSION = "score_session"
GENERATE_RETEACH = "generate_reteach"
MAX_TRIES = 5


def install_sql() -> str:
    """Used once by the migration. A newer procrastinate brings its own upgrade SQL: add it in a
    new migration when changing its version."""
    return (
        f"create schema if not exists {SCHEMA};\n"
        f"set search_path to {SCHEMA};\n"
        f"{SchemaManager.get_schema()}\n"
        "reset search_path;"
    )


async def install(conn: AsyncConnection) -> None:
    raw = await conn.get_raw_connection()
    assert raw.driver_connection is not None
    await raw.driver_connection.execute(install_sql())


def build_queue(settings: Settings) -> App:
    url = settings.database_url.replace("postgres://", "postgresql://", 1)
    return App(
        connector=PsycopgConnector(conninfo=url, kwargs={"options": f"-c search_path={SCHEMA}"})
    )


async def _enqueue(queue: App, task: str, key: str, **args: str) -> None:
    """One waiting job per key, and never two running at once for the same key. The queue is open
    for as long as the process runs (main.py, worker.py): all requests share its connections."""
    job = queue.configure_task(task, allow_unknown=True, lock=key, queueing_lock=key)
    try:
        await job.defer_async(**args)
    except AlreadyEnqueued:
        return


async def enqueue_reading(queue: App, test_id: str, user_id: str) -> None:
    await _enqueue(queue, PROCESS_SHEETS, test_id, test_id=test_id, user_id=user_id)


async def enqueue_scoring(queue: App, session_id: str) -> None:
    await _enqueue(queue, SCORE_SESSION, session_id, session_id=session_id)


async def enqueue_reteach(queue: App, test_id: str, user_id: str) -> None:
    await _enqueue(queue, GENERATE_RETEACH, f"reteach:{test_id}", test_id=test_id, user_id=user_id)
