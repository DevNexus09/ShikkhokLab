"""'Download my data': everything the app holds about a teacher and their classes, as a zip."""

import io
import json
import zipfile

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.authz import TEACHERS, require
from app.deps import CurrentUser
from app.ratelimit import limit
from app.services import account, audit, check, people, practise, prove

EXPORTS_PER_HOUR = 5
HOUR = 3600


def _json(value: BaseModel | list[BaseModel]) -> str:
    items = (
        [v.model_dump(by_alias=True) for v in value]
        if isinstance(value, list)
        else value.model_dump(by_alias=True)
    )
    return json.dumps(items, ensure_ascii=False, indent=2)


async def my_data(db: AsyncSession, user: CurrentUser) -> bytes:
    """shortcut: sent as the response, not as an emailed link, so no copy is stored anywhere;
    move it to a job if a teacher's data ever takes more than a few seconds to gather."""
    require(user, "profile.read")
    await limit(db, "export", user.id, EXPORTS_PER_HOUR, HOUR)
    files = {"account.json": _json(await account.get(db, user.id))}
    if user.role in TEACHERS:
        classes = await people.visible_sections(db, user, "own", real_names=True)
        tests = [await check.test(db, user, t.id) for t in await check.tests(db, user)]
        files |= {
            "classes.json": _json([*classes.values()]),
            "tests.json": _json([*tests]),
            "practice-sessions.json": _json([*await practise.own_sessions(db, user)]),
            "re-checks.json": _json([*await prove.rechecks(db, user)]),
        }
    await audit.record(db, user, "export", "account", user.id)
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for name, text in files.items():
            archive.writestr(name, text)
    return buffer.getvalue()
