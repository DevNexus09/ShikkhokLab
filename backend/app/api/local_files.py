"""Receives signed uploads on a developer's machine and in CI, where there is no R2. Deployed apps
do not have this route (see app/main.py)."""

from typing import Annotated

from fastapi import APIRouter, Query, Request

from app.errors import AppError
from app.schemas.envelope import Envelope, Ok
from app.storage import LOCAL_FILES_PATH, MAX_UPLOAD_BYTES, LocalStorage

router = APIRouter(tags=["local"], include_in_schema=False)


@router.put(f"{LOCAL_FILES_PATH.removeprefix('/api/v1')}/{{key:path}}")
async def upload(
    key: str,
    request: Request,
    content_type: Annotated[str, Query(alias="type")],
    size: int,
    expires: int,
    signature: str,
) -> Envelope[Ok]:
    storage: LocalStorage = request.app.state.storage
    sent_type = request.headers.get("content-type")
    if not storage.allows(key, content_type, size, expires, signature) or sent_type != content_type:
        raise AppError(403, "forbidden", "This upload address is not valid.")
    if size > MAX_UPLOAD_BYTES or request.headers.get("content-length") != str(size):
        raise AppError(413, "too_large", "The file is not the size that was announced.")
    await storage.put(key, await request.body(), content_type)
    return Envelope(data=Ok())
