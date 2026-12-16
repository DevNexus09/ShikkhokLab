"""Every endpoint, for every role and {own, same school, other school}, against access.yaml."""

from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
import yaml
from fastapi import FastAPI
from fastapi.routing import APIRoute, iter_route_contexts
from httpx import AsyncClient
from sqlalchemy import update

from app.db import models as m
from app.db.session import Database
from tests.integration.conftest import API, SignInAs, reseed
from tests.integration.other_teachers import SECTION, SESSION, TEST, add_other_teachers
from tests.seed_data import sections

ACCESS = yaml.safe_load(Path(__file__).with_name("access.yaml").read_text(encoding="utf-8"))
ROLES = {"T": "teacher", "N": "newTeacher", "M": "mentor", "P": "principal"}
OBJECTS = {
    "section_id": SECTION,
    "test_id": TEST,
    "session_id": SESSION,
    "member_id": "tch-tanzila",
    "invite_id": "inv",
}
NOT_OWNED = {"topic": "fractions", "entry_id": "FR-01", "number": 1, "notification_id": "n1"}
CHILDREN = {"photo_id": "as", "student_id": "st"}  # belong to the test in the same path
CLASS = {"classLevel": 8, "section": "Z", "students": 2}
BODIES: dict[str, Any] = {
    "POST /auth/email/verify": {"token": "wrong"},
    "POST /onboarding": {
        "role": "principal",
        "school": "Nowhere",
        "years": "0",
        "classes": [CLASS],
        "topics": ["ratio"],
    },
    "POST /tests": {"sectionId": "", "topic": "fractions"},  # sectionId: see body()
    "POST /tests/{test_id}/photos": {"photos": [{"contentType": "image/jpeg", "size": 1}]},
    "PATCH /tests/{test_id}/photos/{photo_id}": {"studentId": "st"},
    "PATCH /tests/{test_id}/answers/{student_id}/{number}": {"answer": "1/2"},
    "POST /rechecks": {"testId": ""},  # see body()
    "POST /bank/drafts": {"clusterId": "uc", "title": "T", "description": ""},
    "POST /school/consent/document": {"contentType": "application/pdf", "size": 1},
    "PATCH /me": {"subject": "Mathematics"},
    "PATCH /me/preferences": {"notifyWeekly": False},
    "PATCH /school/settings": {"name": "Renamed"},
    "POST /school/invites": {"phone": "01711111111", "role": "teacher"},
    "PATCH /school/members/{member_id}": {"mentorId": None},
    "POST /school/members/{member_id}/remove": {},
    "POST /school/consent": {"signedBy": "Head"},
    "POST /school/quality-consent": {"signedBy": "Head"},
    "POST /feedback": {"note": "A button is missing.", "page": "/app", "version": "dev"},
    "POST /sections": CLASS,
    "POST /sections/{section_id}/students:import": {"csv": "roll,name\n1,Rina"},
    "POST /practise/sessions": {
        "topic": "fractions",
        "seats": {"sabbir": "FR-01"},
        "mode": "text",
        "difficulty": "typical",
        "minutes": 10,
    },
    "POST /mentor/reviews/{session_id}": {"scores": {"clarity": 3}, "pins": []},
    "PATCH /reteach/{test_id}": {},
    "PATCH /reteach/{test_id}/groups": {"studentId": "7A-02", "toGroupId": "g-fr-02"},
    "POST /sathi/messages": {"question": "Which students still think 1/3 > 1/2?"},
}


def routes(app: FastAPI) -> list[str]:
    return [
        f"{method} {(ctx.path or '').removeprefix(API)}"
        for ctx in iter_route_contexts(app.routes)
        if isinstance(ctx.route, APIRoute)
        for method in ctx.methods or ()
    ]


def body(route: str, role: str) -> Any:
    """The request body, naming the caller's own class and student."""
    mine = "-tanzila" if role == "N" else ""
    if route == "POST /rechecks":
        return {"testId": TEST + mine}
    if route == "POST /tests":
        return {**BODIES[route], "sectionId": SECTION + mine}
    if route == "PATCH /tests/{test_id}/photos/{photo_id}":
        return {"studentId": f"st{mine}" if mine else "7A-01"}
    return BODIES.get(route)


def expected(statuses: str | int) -> list[int]:
    return [int(s) for s in str(statuses).split("/")]


def urls(path: str, role: str) -> Iterator[str]:
    """The path filled in with own, same-school and other-school ids (or once, if it has none)."""
    param = next((p for p in OBJECTS if f"{{{p}}}" in path), None)
    if param is None:
        yield path.format(**NOT_OWNED)
        return
    mine = "-tanzila" if role == "N" else ""
    if param == "test_id" and not mine:
        own = path.replace("{student_id}", "7A-33").replace("{photo_id}", "as-own")
        yield own.format(**NOT_OWNED, test_id=TEST)
    for suffix in ((mine,) if mine or param != "test_id" else ()) + ("-same", "-other"):
        children = {name: f"{start}{suffix}" for name, start in CHILDREN.items()}
        yield path.format(**NOT_OWNED, **children, **{param: OBJECTS[param] + suffix})


@pytest.fixture(scope="module")
async def shared_school(seeded_db: Database) -> Any:
    async with seeded_db.sessions() as db:
        await add_other_teachers(db)
    yield
    await reseed(seeded_db)


def test_every_route_is_in_the_table(api_app: FastAPI) -> None:
    listed = [*ACCESS["public"], *ACCESS["platform"], *ACCESS["signed_in"]]

    assert sorted(routes(api_app)) == sorted(listed)


@pytest.mark.parametrize("route", ACCESS["signed_in"])
async def test_signed_out_callers_are_refused(anonymous: AsyncClient, route: str) -> None:
    method, path = route.split(" ")

    res = await anonymous.request(method, API + next(urls(path, "T")), json=BODIES.get(route))

    assert res.status_code == 401
    assert res.json()["error"]["code"] == "unauthenticated"


@pytest.mark.parametrize("role", ROLES)
@pytest.mark.parametrize("route", ACCESS["signed_in"])
async def test_status_matches_the_table(
    shared_school: None, seeded_db: Database, sign_in_as: SignInAs, route: str, role: str
) -> None:
    method, path = route.split(" ")
    client = await sign_in_as(ROLES[role])
    # No worker runs here, so a test left "processing" by another case would stream for ever.
    async with seeded_db.sessions() as db:
        await db.execute(update(m.Diagnostic).values(status="completed"))
        await db.commit()

    got = [
        (await client.request(method, API + url, json=body(route, role))).status_code
        for url in urls(path, role)
    ]

    assert got == expected(ACCESS["signed_in"][route][role])


async def test_principal_never_receives_a_student_name(
    shared_school: None, sign_in_as: SignInAs
) -> None:
    principal = await sign_in_as("principal")
    names = {s.name for section in sections().values() for s in section.students} | {"Zed"}
    allowed = [r for r, roles in ACCESS["signed_in"].items() if 200 in expected(roles["P"])]
    assert len(names) > 50 and len(allowed) > 15

    for route in allowed:
        method, path = route.split(" ")
        if route == "POST /auth/logout":
            continue
        for url in urls(path, "P"):
            res = await principal.request(method, API + url, json=BODIES.get(route))
            leaked = [n for n in names if f'"{n}"' in res.text]
            assert leaked == [], f"{route} names students"
