"""Printing sheets, uploading photos of them, and fixing what could not be read."""

from typing import Annotated, Literal

from pydantic import Field

from app.schemas.account import Name
from app.schemas.base import Schema, Topic
from app.storage import MAX_UPLOAD_BYTES

PhotoType = Literal["image/jpeg", "image/png"]
Failure = Literal[
    "not_an_image",
    "no_markers",
    "blurry",
    "no_qr",
    "old_sheet",
    "other_test",
    "unknown_roll",
    "duplicate_roll",
    "unreadable",
]


class NewTest(Schema):
    section_id: str
    topic: Topic


class PrintedSheet(Schema):
    """One student's copy. `qr` is rows of 0 and 1 (1 = black)."""

    roll: int
    name: str
    qr: list[str]


class NewPhoto(Schema):
    content_type: PhotoType
    size: Annotated[int, Field(gt=0)]


class NewPhotos(Schema):
    photos: Annotated[list[NewPhoto], Field(min_length=1, max_length=60)]


class PhotoUpload(Schema):
    """Where to PUT the file, with the same content type, within 15 minutes."""

    id: str
    url: str


class Photo(Schema):
    id: str
    status: Literal["waiting", "read", "failed"]
    student_id: str | None = None
    failure: Failure | None = None


class AssignPhoto(Schema):
    student_id: str


class ReadingProgress(Schema):
    kind: Literal["progress", "completed", "failed"]
    stage: int
    percent: int
    processed: int
    total: int


class ConfirmedAnswer(Schema):
    answer: Annotated[str, Field(max_length=100)]


class NewBankDraft(Schema):
    cluster_id: str
    title: Name
    description: Annotated[str, Field(max_length=1000)]


class ConsentDocument(Schema):
    content_type: Literal["application/pdf", "image/jpeg", "image/png"]
    size: Annotated[int, Field(gt=0, le=MAX_UPLOAD_BYTES)]


class ConsentUpload(Schema):
    url: str
    document_key: str
