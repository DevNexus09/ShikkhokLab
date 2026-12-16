"""Writes the answer boxes of schools that agreed to it into a folder, for app.ai.eval_sheets.

uv run python -m app.jobs.quality FOLDER

Children's handwriting: use a folder that is deleted afterwards, as the "Quality checks" workflow
does. A school can withdraw, and a copy on someone's laptop would not be deleted.
"""

import asyncio
import json
import sys
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import models as m
from app.db.session import Database
from app.services.account import QUALITY_CHECKS
from app.services.quality import picture_key
from app.storage import MissingFile, Storage, r2_storage, storage_for


async def export(db: AsyncSession, storage: Storage, folder: Path) -> int:
    await asyncio.to_thread(folder.mkdir, parents=True, exist_ok=True)
    rows = await db.execute(
        select(m.LabelledAnswer)
        .join(m.Consent, m.Consent.school_id == m.LabelledAnswer.school_id)
        .where(m.Consent.kind == QUALITY_CHECKS)
        .order_by(m.LabelledAnswer.created_at, m.LabelledAnswer.id)
    )
    labels = []
    for row in rows.scalars():
        try:
            picture = await storage.get(picture_key(row.school_id, row.id))
        except MissingFile:
            continue
        name = f"{row.id}.png"
        await asyncio.to_thread((folder / name).write_bytes, picture)
        labels.append({"box": name, "question": row.question, "answer": row.answer})
    text = json.dumps(labels, ensure_ascii=False, indent=2)
    await asyncio.to_thread((folder / "labels.json").write_text, text, "utf-8")
    return len(labels)


async def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    settings = get_settings()
    # The workflow reads the real bucket without being a deployed app.
    storage = r2_storage(settings) if settings.r2_bucket else storage_for(settings)
    database = Database(settings.database_url)
    async with database.sessions() as db:
        count = await export(db, storage, Path(sys.argv[1]))
    await database.dispose()
    print(f"{count} answer boxes written")  # CLI output


if __name__ == "__main__":
    asyncio.run(main())
