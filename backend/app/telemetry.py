"""Error reports (Sentry) and traces and metrics (OpenTelemetry), when their addresses are set.

Neither may carry what a student wrote, a name or a phone number: no request data, no variables, no
query values. Error texts that quote their input are replaced too.
"""

from typing import TYPE_CHECKING, Any

import sentry_sdk
from fastapi import FastAPI
from opentelemetry import metrics, trace
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.trace import Span

from app.config import Settings
from app.db.session import Database

if TYPE_CHECKING:
    from sentry_sdk._types import DataCollectionUserOptions, Event, Hint

tracer = trace.get_tracer("shikkhok")  # does nothing until start() has an address to send to

QUOTES_ITS_INPUT = ("ValidationError", "JSONDecodeError", "DBAPIError")
NOTHING: "DataCollectionUserOptions" = {
    "user_info": False,
    "cookies": {"mode": "off"},
    "http_headers": {"request": {"mode": "off"}},
    "http_bodies": [],
    "url_query_params": {"mode": "off"},
    "gen_ai": {"inputs": False, "outputs": False},
    "database_query_data": False,
    "queues": False,
    "stack_frame_variables": False,
}


def _scrub(event: "Event", hint: "Hint") -> "Event":
    """`hint` has the error itself, so its parent classes can be checked by name."""
    error = (hint.get("exc_info") or (None, None))[1]
    quoting = set()
    while error is not None:
        names = {c.__name__ for c in type(error).__mro__}
        if names.intersection(QUOTES_ITS_INPUT):
            quoting.add(type(error).__name__)
        error = error.__cause__ or error.__context__
    for value in event.get("exception", {}).get("values", []):
        if value.get("type") in quoting:
            value["value"] = "(hidden: it can quote student data)"
    return event


def start_sentry(settings: Settings, **options: Any) -> None:
    if settings.sentry_dsn:
        sentry_sdk.init(
            dsn=settings.sentry_dsn.get_secret_value(),
            environment=settings.env,
            release=settings.app_version,
            data_collection=NOTHING,
            before_send=_scrub,
            max_breadcrumbs=0,  # log lines before the error
            **options,
        )


def _path_only(span: Span, scope: dict[str, Any]) -> None:
    """Addresses of live lessons and uploads are signed: their query is a way in."""
    for name in ("http.url", "http.target", "url.full", "url.query"):
        span.set_attribute(name, scope.get("path", ""))


def start(settings: Settings, database: Database, app: FastAPI | None = None) -> None:
    """Called once by each process: the API (with its `app`) and the worker."""
    start_sentry(settings)
    address = settings.otel_exporter_otlp_endpoint
    if not address:
        return
    resource = Resource.create(
        {
            "service.name": "shikkhok-api" if app else "shikkhok-worker",
            "service.version": settings.app_version,
            "deployment.environment": settings.env,
        }
    )
    # The exporters read OTEL_EXPORTER_OTLP_ENDPOINT and OTEL_EXPORTER_OTLP_HEADERS themselves.
    traces = TracerProvider(resource=resource)
    traces.add_span_processor(BatchSpanProcessor(OTLPSpanExporter()))
    trace.set_tracer_provider(traces)
    reader = PeriodicExportingMetricReader(OTLPMetricExporter())
    metrics.set_meter_provider(MeterProvider([reader], resource=resource))
    HTTPXClientInstrumentor().instrument()  # type: ignore[no-untyped-call]
    SQLAlchemyInstrumentor().instrument(  # type: ignore[no-untyped-call]
        engine=database.engine.sync_engine
    )
    if app:
        FastAPIInstrumentor.instrument_app(
            app,
            server_request_hook=_path_only,
            excluded_urls="health,ready",
            exclude_spans=["receive", "send"],
        )
