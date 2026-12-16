"""In-app notices, and the email that goes with each."""

import logging
from typing import TYPE_CHECKING

from sqlalchemy.dialects.postgresql import insert

from app import security
from app.db import models as m
from app.schemas.account import Preferences

if TYPE_CHECKING:
    from app.pipeline.process import Deps

logger = logging.getLogger(__name__)


async def tell(
    deps: "Deps",
    school_id: str,
    user_id: str,
    title: str,
    path: str,
    only_if: str | None = None,
    once: str | None = None,
) -> None:
    """Called after the work itself is saved. Never raises: a lost notice must not undo the work.
    `only_if` names the preference with which the user can switch this notice off; those also go to
    the phone of whoever asked for that. `once` is the notice's id: it is sent one time only."""
    try:
        async with deps.database.sessions() as db:
            user = await db.get_one(m.User, user_id)
            wants = Preferences.model_validate(user.preferences)
            if only_if and not getattr(wants, only_if):
                return
            added = await db.execute(
                insert(m.Notification)
                .values(
                    id=once or security.new_id("n"),
                    school_id=school_id,
                    user_id=user_id,
                    title=title,
                    position=0,
                    time_label="",
                    unread=True,
                )
                .on_conflict_do_nothing()
                .returning(m.Notification.id)
            )
            is_new = added.first() is not None
            email = user.email if user.email_verified else None
            phone = user.phone if only_if and wants.notify_sms else None
            await db.commit()
        if not is_new:
            return
        link = f"{deps.web_url}{path}"
        if email:
            await deps.notifier.email(email, title, f"{title}.\n\nOpen it here: {link}")
        if phone:
            await deps.notifier.sms(phone, f"{title}. {link}")
    except Exception:
        logger.exception("user %s was not told: %s", user_id, title)
