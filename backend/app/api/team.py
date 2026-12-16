from fastapi import APIRouter, BackgroundTasks

from app.api.auth import Notify
from app.deps import AppSettings, Db, Me, User
from app.schemas.account import Account
from app.schemas.envelope import Envelope
from app.schemas.team import MentorPatch, MyInvite, NewInvite, RemoveMember, Team
from app.services import team

router = APIRouter(tags=["team"])


@router.get("/school/team")
async def get_team(db: Db, user: User) -> Envelope[Team]:
    return Envelope(data=await team.team(db, user))


@router.post("/school/invites")
async def invite(
    body: NewInvite,
    db: Db,
    user: User,
    settings: AppSettings,
    notifier: Notify,
    tasks: BackgroundTasks,
) -> Envelope[Team]:
    return Envelope(data=await team.invite(db, user, settings, notifier, tasks, body))


@router.delete("/school/invites/{invite_id}")
async def cancel_invite(invite_id: str, db: Db, user: User) -> Envelope[Team]:
    return Envelope(data=await team.cancel_invite(db, user, invite_id))


@router.patch("/school/members/{member_id}")
async def set_mentor(member_id: str, body: MentorPatch, db: Db, user: User) -> Envelope[Team]:
    return Envelope(data=await team.set_mentor(db, user, member_id, body))


@router.post("/school/members/{member_id}/remove")
async def remove_member(member_id: str, body: RemoveMember, db: Db, user: User) -> Envelope[Team]:
    return Envelope(data=await team.remove_member(db, user, member_id, body))


@router.get("/invites")
async def my_invites(db: Db, me: Me) -> Envelope[list[MyInvite]]:
    return Envelope(data=await team.my_invites(db, me))


@router.post("/invites/{invite_id}/accept")
async def accept_invite(invite_id: str, db: Db, me: Me) -> Envelope[Account]:
    return Envelope(data=await team.accept_invite(db, me, invite_id))
