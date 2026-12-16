"""Column helpers shared by the models."""

from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Text, func
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column

Json = dict[str, Any] | list[Any]
TextArray = ARRAY(Text)


def school_fk() -> Mapped[str]:
    return mapped_column(ForeignKey("schools.id", ondelete="CASCADE"), index=True)


class Timestamps:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


__all__ = ["JSONB", "Json", "TextArray", "Timestamps", "school_fk"]
