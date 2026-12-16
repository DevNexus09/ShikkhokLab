"""What our staff can turn off for one school at once, when something goes wrong there."""

from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m

Switch = Literal["voicePractice", "aiSathi"]  # in schools.settings; missing = on


def on(school: m.School, switch: Switch) -> bool:
    return bool(school.settings.get(switch, True))


async def is_on(db: AsyncSession, school_id: str, switch: Switch) -> bool:
    return on(await db.get_one(m.School, school_id), switch)
