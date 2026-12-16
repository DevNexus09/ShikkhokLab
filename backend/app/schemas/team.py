"""Who is in a school, and invitations to join it."""

from app.schemas.account import Phone
from app.schemas.base import Role, Schema


class TeamMember(Schema):
    id: str
    name: str
    role: Role
    is_admin: bool
    mentor_id: str | None = None


class PendingInvite(Schema):
    id: str
    phone: str
    role: Role


class Team(Schema):
    members: list[TeamMember]
    invites: list[PendingInvite]


class NewInvite(Schema):
    phone: Phone
    role: Role


class MentorPatch(Schema):
    mentor_id: str | None  # null = no mentor


class MyInvite(Schema):
    id: str
    school: str
    role: Role


class RemoveMember(Schema):
    """Someone who leaves. Their classes, with every test, go to a colleague."""

    classes_to: str | None = None
