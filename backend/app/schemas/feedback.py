"""What people tell us from inside the app, and what our staff see of it."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from app.schemas.base import Role, Schema
from app.storage import MAX_UPLOAD_BYTES

FeedbackStatus = Literal["new", "in-progress", "done"]


class NewFeedback(Schema):
    note: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    page: Annotated[str, Field(max_length=200)]  # the path only, never a query
    version: Annotated[str, Field(max_length=60)]
    # The browser turns every picture into a JPEG first, which also drops its location data.
    screenshot_size: Annotated[int, Field(gt=0, le=MAX_UPLOAD_BYTES)] | None = None


class FeedbackSent(Schema):
    id: str
    upload_url: str | None = None  # where to PUT the screenshot


class FeedbackReport(Schema):
    id: str
    school: str
    user: str
    role: Role | None = None  # none: they have left the school
    page: str
    version: str
    note: str
    has_screenshot: bool
    status: FeedbackStatus
    created_at: datetime


class FeedbackPatch(Schema):
    status: FeedbackStatus
