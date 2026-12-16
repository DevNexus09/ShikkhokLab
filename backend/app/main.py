import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.ai.classroom import students_for
from app.ai.speech import speech_for
from app.api import (
    account,
    admin,
    auth,
    check,
    dashboards,
    feedback,
    health,
    live,
    local_files,
    mentor,
    people,
    practise,
    prove,
    reading,
    reteach,
    sathi,
    team,
)
from app.config import Settings, get_settings
from app.db.session import Database
from app.errors import install_error_handlers
from app.headers import SecurityHeadersMiddleware
from app.idempotency import IdempotencyMiddleware
from app.jobs.queue import build_queue
from app.jobs.worker import build_deps, work
from app.logging import RequestIdMiddleware, configure_logging
from app.openapi import build_openapi
from app.services.live_room import Tools
from app.services.notify import notifier_for
from app.storage import storage_for
from app.telemetry import start as start_telemetry

API_PREFIX = "/api/v1"


def create_app(settings: Settings | None = None) -> FastAPI:
    """App factory. Run with: uvicorn --factory app.main:create_app"""
    settings = settings or get_settings()
    configure_logging()
    db = Database(settings.database_url)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        # Deployed apps run the worker as its own process (fly.*.toml).
        worker = None if settings.is_deployed else asyncio.create_task(work(settings, db))
        async with app.state.queue.open_async():
            yield
        if worker:
            worker.cancel()
            await asyncio.gather(worker, return_exceptions=True)
        await db.dispose()

    app = FastAPI(
        title="Shikkhok Lab API",
        version=settings.app_version,
        lifespan=lifespan,
        # One schema per model, so the generated TypeScript types keep every field.
        separate_input_output_schemas=False,
        # No list of every route for whoever finds the address; /docs needs it too.
        openapi_url=None if settings.is_deployed else "/openapi.json",
    )
    app.state.settings = settings
    app.state.db = db
    app.state.storage = storage_for(settings)
    app.state.queue = build_queue(settings)
    app.state.classroom = Tools(
        database=db,
        storage=app.state.storage,
        speech=speech_for(settings),
        students=students_for(settings),
    )
    app.state.notifier = notifier_for(settings)
    app.state.deps = build_deps(settings, db)
    app.add_middleware(IdempotencyMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["content-type", "x-csrf-token", "x-request-id", "idempotency-key"],
        expose_headers=["x-request-id"],
    )
    app.add_middleware(RequestIdMiddleware)
    if settings.is_deployed:
        app.add_middleware(SecurityHeadersMiddleware)
    install_error_handlers(app)
    for router in (
        health,
        auth,
        account,
        team,
        people,
        check,
        reading,
        practise,
        mentor,
        live,
        prove,
        reteach,
        dashboards,
        sathi,
        feedback,
        admin,
    ):
        app.include_router(router.router, prefix=API_PREFIX)
    if not settings.is_deployed:
        app.include_router(local_files.router, prefix=API_PREFIX)
    start_telemetry(settings, db, app)
    app.openapi = lambda: build_openapi(app)  # type: ignore[method-assign]
    return app
