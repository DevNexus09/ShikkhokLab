"""A school's members and invitations. Only the school's admins manage them."""

from datetime import UTC, datetime, timedelta

from fastapi import BackgroundTasks
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import security
from app.authz import TEACHERS, require
from app.config import Settings
from app.db import models as m
from app.deps import CurrentUser, SignedIn, not_found
from app.errors import AppError
from app.ratelimit import limit
from app.repositories import account as account_repo
from app.schemas.account import Account
from app.schemas.team import (
    MentorPatch,
    MyInvite,
    NewInvite,
    PendingInvite,
    RemoveMember,
    Team,
    TeamMember,
)
from app.services import account, audit
from app.services.auth import SMS_ALL, SMS_PER_DAY
from app.services.notify import Notifier

INVITE_LIFE = timedelta(days=14)
DAY = 86_400
# Every invitation is an SMS we pay for, to a number the admin typed.
INVITES_PER_DAY = 50
INVITES_PER_PHONE = 3


async def team(db: AsyncSession, user: CurrentUser) -> Team:
    require(user, "school.manage")
    members = await db.execute(
        select(m.User, m.Membership)
        .join(m.Membership, m.Membership.user_id == m.User.id)
        .where(m.Membership.school_id == user.school_id)
        .order_by(m.Membership.position, m.User.name)
    )
    invites = await db.execute(
        select(m.Invite)
        .where(m.Invite.school_id == user.school_id, m.Invite.expires_at > datetime.now(UTC))
        .order_by(m.Invite.expires_at)
    )
    return Team(
        members=[
            TeamMember.model_validate(
                {
                    "id": person.id,
                    "name": person.name,
                    "role": member.role,
                    "is_admin": member.is_admin,
                    "mentor_id": member.mentor_id,
                }
            )
            for person, member in members.all()
        ],
        invites=[
            PendingInvite.model_validate({"id": i.id, "phone": i.phone, "role": i.role})
            for i in invites.scalars()
        ],
    )


async def invite(
    db: AsyncSession,
    user: CurrentUser,
    settings: Settings,
    notifier: Notifier,
    tasks: BackgroundTasks,
    new: NewInvite,
) -> Team:
    """Inviting the same phone again replaces the earlier invitation."""
    require(user, "school.manage")
    await limit(db, "invite", user.school_id, INVITES_PER_DAY, DAY)
    await limit(db, SMS_ALL, "", SMS_PER_DAY, DAY)
    await limit(db, "invite-phone", new.phone, INVITES_PER_PHONE, DAY)
    await db.execute(
        delete(m.Invite).where(m.Invite.school_id == user.school_id, m.Invite.phone == new.phone)
    )
    db.add(
        m.Invite(
            id=security.new_id("inv"),
            school_id=user.school_id,
            phone=new.phone,
            role=new.role,
            expires_at=datetime.now(UTC) + INVITE_LIFE,
        )
    )
    await db.commit()
    await audit.record(db, user, "create", "invite")
    # The school's name is left out: anyone can name a school, and this goes to any number.
    tasks.add_task(
        notifier.sms,
        new.phone,
        "You are invited to join a school on Shikkhok Lab. Sign up with this number: "
        f"{settings.web_url}/signup",
    )
    return await team(db, user)


async def cancel_invite(db: AsyncSession, user: CurrentUser, invite_id: str) -> Team:
    require(user, "school.manage")
    gone = await db.execute(
        delete(m.Invite)
        .where(m.Invite.id == invite_id, m.Invite.school_id == user.school_id)
        .returning(m.Invite.id)
    )
    if gone.first() is None:
        raise not_found("Invitation", invite_id)
    await db.commit()
    return await team(db, user)


async def set_mentor(
    db: AsyncSession, user: CurrentUser, member_id: str, patch: MentorPatch
) -> Team:
    """Who sees the sessions this teacher shares."""
    require(user, "school.manage")
    member = await db.get(m.Membership, (member_id, user.school_id))
    if member is None:
        raise not_found("Member", member_id)
    if member.role not in TEACHERS:
        raise AppError(422, "not_a_teacher", "Only teachers have a mentor.")
    if patch.mentor_id is not None:
        mentor = await db.get(m.Membership, (patch.mentor_id, user.school_id))
        if mentor is None or mentor.role != "mentor":
            raise not_found("Mentor", patch.mentor_id)
    member.mentor_id = patch.mentor_id
    await db.commit()
    await audit.record(db, user, "set-mentor", "member", member_id)
    return await team(db, user)


async def remove_member(
    db: AsyncSession, user: CurrentUser, member_id: str, body: RemoveMember
) -> Team:
    """Someone left the school: they are signed out and see nothing of it from now on. Their classes
    go to a colleague; the lessons they taught stay in the school's figures."""
    require(user, "school.manage")
    member = await db.get(m.Membership, (member_id, user.school_id), with_for_update=True)
    if member is None:
        raise not_found("Member", member_id)
    if member_id == user.id:  # so a school always keeps an admin
        raise AppError(409, "own_account", "You cannot remove yourself. Ask another admin.")
    theirs = (m.Section.school_id == user.school_id, m.Section.teacher_id == member_id)
    classes = list((await db.execute(select(m.Section.id).where(*theirs))).scalars())
    if classes:
        if body.classes_to is None:
            raise AppError(409, "has_classes", "Choose who takes over their classes first.")
        heir = await db.get(m.Membership, (body.classes_to, user.school_id), with_for_update=True)
        if heir is None or heir.role not in TEACHERS or heir is member:
            raise not_found("Teacher", body.classes_to)
        try:
            await db.execute(update(m.Section).where(*theirs).values(teacher_id=heir.user_id))
        except IntegrityError as exc:
            await db.rollback()
            raise AppError(
                409,
                "already_exists",
                "That teacher already has one of these classes. Choose someone else.",
            ) from exc
        heir.section_ids = [*heir.section_ids, *classes]
    await db.execute(
        update(m.Membership)
        .where(m.Membership.school_id == user.school_id, m.Membership.mentor_id == member_id)
        .values(mentor_id=None)
    )
    await db.delete(member)
    await db.execute(delete(m.AuthSession).where(m.AuthSession.user_id == member_id))
    await audit.record(db, user, "remove", "member", member_id)
    return await team(db, user)


async def my_invites(db: AsyncSession, me: SignedIn) -> list[MyInvite]:
    """Open invitations for the caller's phone, which they proved at sign-up."""
    rows = await db.execute(
        select(m.Invite, m.School.name)
        .join(m.School, m.School.id == m.Invite.school_id)
        .join(m.User, m.User.phone == m.Invite.phone)
        .where(
            m.User.id == me.user_id,
            m.Invite.expires_at > datetime.now(UTC),
            m.School.deleted_at.is_(None),
        )
        .order_by(m.Invite.expires_at.desc())
    )
    return [
        MyInvite.model_validate({"id": i.id, "school": name, "role": i.role})
        for i, name in rows.all()
    ]


async def accept_invite(db: AsyncSession, me: SignedIn, invite_id: str) -> Account:
    """shortcut: only for people without a school; moving or belonging to two needs a school
    switch first (see repositories/account.py)."""
    user = await db.get_one(m.User, me.user_id, with_for_update=True)
    if invite_id not in {i.id for i in await my_invites(db, me)}:
        raise not_found("Invitation", invite_id)
    if await account_repo.membership(db, user.id) is not None:
        raise AppError(409, "already_in_a_school", "You already belong to a school.")
    taken = (
        await db.execute(delete(m.Invite).where(m.Invite.id == invite_id).returning(m.Invite))
    ).scalar_one_or_none()
    if taken is None:  # cancelled a moment ago
        raise not_found("Invitation", invite_id)
    db.add(m.Membership(user_id=user.id, school_id=taken.school_id, role=taken.role))
    await db.commit()
    return await account.get(db, user.id)
