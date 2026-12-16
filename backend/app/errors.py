import logging
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import DBAPIError
from starlette.exceptions import HTTPException

logger = logging.getLogger(__name__)

NULL_CHARACTER = ("22021", "22P05")  # Postgres error codes: in a text, and in JSON
INTERNAL_MESSAGE = "Something went wrong on our side. Please try again."


class AppError(Exception):
    """An expected failure with a message that is safe to show to users."""

    def __init__(self, status: int, code: str, message: str, details: object = None) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.details = details


def error_response(status: int, code: str, message: str, details: object = None) -> JSONResponse:
    body: dict[str, object] = {"code": code, "message": message}
    if details is not None:
        body["details"] = jsonable_encoder(details)
    return JSONResponse(status_code=status, content={"error": body})


def _code_for(status: int) -> str:
    return HTTPStatus(status).phrase.lower().replace(" ", "_")


async def _app_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AppError)
    return error_response(exc.status, exc.code, exc.message, exc.details)


async def _http_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, HTTPException)
    return error_response(exc.status_code, _code_for(exc.status_code), str(exc.detail))


async def _validation_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    # Never echo the input back: it can hold a password.
    problems = [{k: e[k] for k in ("loc", "msg", "type")} for e in exc.errors()]
    return error_response(422, "validation_error", "Some fields are not valid.", problems)


async def _database_error(_: Request, exc: Exception) -> JSONResponse:
    """Postgres cannot store the null character, which no keyboard types, in any text."""
    assert isinstance(exc, DBAPIError)
    if getattr(exc.orig, "sqlstate", None) in NULL_CHARACTER:
        return error_response(422, "validation_error", "Some fields are not valid.")
    raise exc


async def _unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("unhandled error on %s %s", request.method, request.url.path, exc_info=exc)
    return error_response(500, "internal_error", INTERNAL_MESSAGE)


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, _app_error)
    app.add_exception_handler(HTTPException, _http_error)
    app.add_exception_handler(RequestValidationError, _validation_error)
    app.add_exception_handler(DBAPIError, _database_error)
    app.add_exception_handler(Exception, _unexpected_error)
