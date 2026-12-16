"""Runs background jobs. In production its own process: uv run python -m app.jobs.worker
On a developer's machine and in CI the API starts it too (see app/main.py)."""

import asyncio
import logging
import signal
from collections.abc import AsyncIterator, Coroutine
from contextlib import asynccontextmanager, suppress
from typing import Any

from asyncpg.exceptions import CannotConnectNowError  # type: ignore[import-untyped]
from procrastinate import App, JobContext, RetryStrategy
from sqlalchemy.exc import DBAPIError

from app.ai.claude import AIUnavailable, ClaudeClient, build_client
from app.ai.coach import ClaudeCoach, Coach
from app.ai.fake import FakeCoach, FakePackWriter, FakeSathi, FakeSheetReader
from app.ai.reteach import ClaudePackWriter, PackWriter
from app.ai.sathi import Assistant, ClaudeSathi
from app.ai.sheets import ClaudeSheetReader, OnUsage, SheetReader
from app.config import Settings, get_settings
from app.db.session import Database
from app.jobs.queue import (
    GENERATE_RETEACH,
    MAX_TRIES,
    PROCESS_SHEETS,
    SCORE_SESSION,
    build_queue,
)
from app.jobs.schools import daily
from app.logging import configure_logging
from app.pipeline.process import Deps, mark_failed, process_test
from app.services import budget, coaching, reminders, reteach
from app.services.lessons import end_abandoned
from app.services.notify import notifier_for
from app.storage import storage_for
from app.telemetry import start as start_telemetry
from app.telemetry import tracer

logger = logging.getLogger(__name__)

RESTART_SECONDS = 5
KEEP_JOBS_HOURS = 30 * 24
# Time to finish what is running when told to stop (kill_timeout in fly.*.toml is a little more).
# A job cut off after that starts again, and skips what it had saved.
FINISH_SECONDS = 100


def build_deps(settings: Settings, database: Database) -> Deps:
    def client() -> ClaudeClient:
        key = settings.anthropic_api_key
        return build_client(settings.llm_mode, key.get_secret_value() if key else None)

    def reader(on_usage: OnUsage) -> SheetReader:
        if settings.llm_mode == "fake":
            return FakeSheetReader()
        return ClaudeSheetReader(client(), on_usage)

    def coach(on_usage: OnUsage) -> Coach:
        return FakeCoach() if settings.llm_mode == "fake" else ClaudeCoach(client(), on_usage)

    def writer(on_usage: OnUsage) -> PackWriter:
        if settings.llm_mode == "fake":
            return FakePackWriter()
        return ClaudePackWriter(client(), on_usage)

    def sathi(on_usage: OnUsage) -> Assistant:
        return FakeSathi() if settings.llm_mode == "fake" else ClaudeSathi(client(), on_usage)

    return Deps(
        database=database,
        storage=storage_for(settings),
        reader=reader,
        coach=coach,
        writer=writer,
        sathi=sathi,
        notifier=notifier_for(settings),
        web_url=settings.web_url,
    )


class Interrupted(Exception):
    """Something that passes by itself: the job is tried again."""


def _passes_by_itself(exc: Exception) -> bool:
    if isinstance(exc, DBAPIError):  # the database restarted, not a mistake in a query
        return exc.connection_invalidated
    return isinstance(exc, AIUnavailable | OSError | CannotConnectNowError)


@asynccontextmanager
async def _giving_up(context: JobContext, mark: Coroutine[Any, Any, None]) -> AsyncIterator[None]:
    """`mark` tells the teacher that the job failed: when trying again would not help, or no tries
    are left."""
    try:
        with tracer.start_as_current_span(f"job {context.job.task_name}", record_exception=False):
            yield
    except Exception as exc:
        passes = _passes_by_itself(exc)
        if not passes or context.job.attempts >= MAX_TRIES:
            await mark
        if passes:
            raise Interrupted(str(exc)) from exc
        raise
    finally:
        mark.close()


async def restart_stalled(app: App) -> None:
    """Jobs whose worker died half way (a deploy, a crash) start again."""
    for job in await app.job_manager.get_stalled_jobs():
        await app.job_manager.retry_job(job)


def build_worker(settings: Settings, deps: Deps) -> App:
    app = build_queue(settings)

    # Waits 4, 16, 64... seconds between tries while Claude or the database is away.
    retry = RetryStrategy(
        max_attempts=MAX_TRIES, exponential_wait=4, retry_exceptions={Interrupted}
    )

    @app.task(name=PROCESS_SHEETS, pass_context=True, retry=retry)
    async def process_sheets(context: JobContext, test_id: str, user_id: str) -> None:
        async with _giving_up(context, mark_failed(deps, test_id)):
            await process_test(deps, test_id, user_id)

    @app.task(name=SCORE_SESSION, pass_context=True, retry=retry)
    async def score_session(context: JobContext, session_id: str) -> None:
        async with _giving_up(context, coaching.mark_failed(deps, session_id)):
            await coaching.score_session(deps, session_id)

    @app.task(name=GENERATE_RETEACH, pass_context=True, retry=retry)
    async def generate_reteach(context: JobContext, test_id: str, user_id: str) -> None:
        async with _giving_up(context, reteach.mark_failed(deps, test_id)):
            await reteach.write_pack(deps, test_id, user_id)

    @app.periodic(cron="*/5 * * * *")
    @app.task(name="end_abandoned_lessons", queueing_lock="end_abandoned_lessons")
    async def end_abandoned_lessons(timestamp: int) -> None:
        async with deps.database.sessions() as db:
            await end_abandoned(db, app)

    @app.periodic(cron="*/5 * * * *")
    @app.task(name="rescue_stalled", queueing_lock="rescue_stalled")
    async def rescue_stalled(timestamp: int) -> None:
        await restart_stalled(app)

    @app.periodic(cron="0 * * * *")
    @app.task(name="warn_budgets", queueing_lock="warn_budgets")
    async def warn_budgets(timestamp: int) -> None:
        await budget.warn_schools(deps)

    @app.periodic(cron="0 2 * * *")  # 08:00 in Bangladesh, before the first lesson
    @app.task(name="send_reminders", queueing_lock="send_reminders")
    async def send_reminders(timestamp: int) -> None:
        await reminders.send_due(deps)

    @app.periodic(cron="0 20 * * *")  # 02:00 in Bangladesh
    @app.task(name="daily", queueing_lock="daily")
    async def run_daily(timestamp: int) -> None:
        async with deps.database.sessions() as db:
            await daily(db, deps.storage)
        await app.job_manager.delete_old_jobs(KEEP_JOBS_HOURS, include_failed=True)

    return app


async def work(settings: Settings, database: Database) -> None:
    """Until cancelled, which lets running jobs finish first. The library's worker simply returns
    when it loses the database: then it is started again."""
    while True:
        app = build_worker(settings, build_deps(settings, database))
        try:
            async with app.open_async():
                await app.run_worker_async(
                    concurrency=2,
                    install_signal_handlers=False,
                    shutdown_graceful_timeout=FINISH_SECONDS,
                )
            logger.error("the worker stopped by itself; starting it again")
        except Exception:
            logger.exception("the worker could not run; starting it again")
        await asyncio.sleep(RESTART_SECONDS)


async def main() -> None:
    configure_logging()
    settings = get_settings()
    database = Database(settings.database_url)
    start_telemetry(settings, database)
    working = asyncio.create_task(work(settings, database))
    for stop in (signal.SIGTERM, signal.SIGINT):
        asyncio.get_running_loop().add_signal_handler(stop, working.cancel)
    with suppress(asyncio.CancelledError):
        await working
    await database.dispose()


if __name__ == "__main__":
    asyncio.run(main())
