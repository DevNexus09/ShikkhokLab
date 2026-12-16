"""Who may do what: one table. Every service method that serves a school member calls require().

A role missing from a rule gets 403. "own" means the caller's own sections, tests and practice
sessions (for a mentor: sessions their own teachers shared); anything outside it is a 404, so
nobody can find out that it exists. "school" means everything in the caller's school.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

from app.deps import CurrentUser
from app.errors import AppError
from app.schemas.base import Role

Scope = Literal["own", "school"]


@dataclass(frozen=True)
class Rule:
    roles: Mapping[Role, Scope]
    admin: Scope | None = None  # what a school admin gets, whatever their role


TEACHERS: Mapping[Role, Scope] = {"teacher": "own", "newTeacher": "own"}
EVERYONE: Mapping[Role, Scope] = {
    "teacher": "own",
    "newTeacher": "own",
    "mentor": "own",
    "principal": "own",
}

RULES: Mapping[str, Rule] = {
    "profile.read": Rule(EVERYONE),
    "mentor.read": Rule(TEACHERS),
    "teachers.list": Rule({"mentor": "school", "principal": "school"}, admin="school"),
    "sections.read": Rule({**TEACHERS, "principal": "school"}),
    "sections.create": Rule(TEACHERS, admin="school"),
    "students.import": Rule(TEACHERS, admin="school"),
    "school.manage": Rule({}, admin="school"),
    "bank.read": Rule(EVERYONE),
    "tests.list": Rule({**TEACHERS, "principal": "school"}),  # class-level figures, no names
    "tests.read": Rule(TEACHERS),
    "tests.run": Rule(TEACHERS),  # create, print, upload, read and correct
    "sheets.read": Rule(TEACHERS),
    "readiness.read": Rule({"newTeacher": "own"}),
    "practice.read": Rule(TEACHERS),
    "practice.run": Rule(TEACHERS),  # start, teach and end a rehearsal
    "session.read": Rule({**TEACHERS, "mentor": "own"}),
    "session.share": Rule(TEACHERS),
    "reviews.manage": Rule({"mentor": "own"}),
    "rechecks.read": Rule(TEACHERS),
    "rechecks.run": Rule(TEACHERS),  # create, and mark as printed
    "reteach.read": Rule(TEACHERS),
    "reteach.edit": Rule(TEACHERS),  # generate, move students, reword, rewrite in Bangla
    "dashboard.read": Rule(TEACHERS),
    "principal.read": Rule({"principal": "school"}),
    "sathi.ask": Rule(EVERYONE),
    "feedback.send": Rule(EVERYONE),
}


def require(user: CurrentUser, action: str) -> Scope:
    rule = RULES[action]
    scope = (user.is_admin and rule.admin) or rule.roles.get(user.role)
    if not scope:
        raise AppError(403, "forbidden", "Your role does not have access to this.")
    return scope
