from pydantic import BaseModel


class Envelope[T](BaseModel):
    """Every successful response: {"data": ...}. Errors use {"error": {...}} (app/errors.py)."""

    data: T


class Ok(BaseModel):
    ok: bool = True
