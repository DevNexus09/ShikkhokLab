"""Reteach packs for real: written by the worker, checked by code, then changed by the teacher."""

from collections.abc import Sequence
from dataclasses import replace
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, func, select, update

from app.ai.claude import AIUnavailable
from app.ai.fake import FakePackWriter
from app.ai.reteach import Brief
from app.config import Settings
from app.db import models as m
from app.db.session import Database
from app.domain.reteach import PackDraft
from app.jobs.worker import build_deps, build_worker
from app.pipeline.process import Deps
from app.schemas.prove import ReteachText
from app.services.reteach import mark_failed, write_pack
from tests.integration.conftest import API, Outbox, SignInAs
from tests.integration.test_reading import data
from tests.seed_data import bank

pytestmark = pytest.mark.usefixtures("fresh_db")

TEST = "t-7a-fractions"
ME = "tch-ashish"


@pytest.fixture
async def deps(api_settings: Settings, seeded_db: Database, outbox: Outbox) -> Deps:
    """The demo test without its pack, as right after a check."""
    async with seeded_db.sessions() as db:
        await db.execute(delete(m.ReteachPack).where(m.ReteachPack.test_id == TEST))
        await db.execute(
            update(m.User).where(m.User.id == ME).values(email="a@b.test", email_verified=True)
        )
        await db.commit()
    return replace(build_deps(api_settings, seeded_db), notifier=outbox)


async def status(api: AsyncClient) -> str:
    found: str = (await data(api, "GET", f"/reteach/{TEST}/status"))["status"]
    return found


async def generate(api: AsyncClient, deps: Deps) -> Any:
    await data(api, "POST", f"/reteach/{TEST}:generate")
    await write_pack(deps, TEST, ME)
    return await data(api, "GET", f"/reteach/{TEST}")


async def test_the_worker_writes_a_pack_for_the_whole_class(
    api: AsyncClient, deps: Deps, api_settings: Settings, outbox: Outbox, seeded_db: Database
) -> None:
    assert (await api.get(f"{API}/reteach/{TEST}")).status_code == 404
    assert await status(api) == "none"

    await data(api, "POST", f"/reteach/{TEST}:generate")
    await data(api, "POST", f"/reteach/{TEST}:generate")  # a second tap changes nothing
    assert await status(api) == "generating"
    assert (await api.get(f"{API}/reteach/{TEST}")).status_code == 404
    worker = build_worker(api_settings, deps)
    async with worker.open_async():
        await worker.run_worker_async(wait=False, install_signal_handlers=False)

    assert await status(api) == "ready"
    pack = await data(api, "GET", f"/reteach/{TEST}")
    students = [s for g in pack["groups"] for s in g["studentIds"]]
    assert (pack["title"], len(students), len(set(students))) == ("7A Fractions", 40, 40)
    real_moves = {move.title for entry in bank().values() for move in entry.clearing_moves}
    assert {s["move"] for s in pack["lessonPlan"]} <= real_moves
    assert "needsReview" not in str(pack)
    title = "Your reteach pack for 7A Fractions is ready"
    [(to, text)] = outbox.messages
    assert to == "a@b.test" and title in text and f"/app/reteach/{TEST}" in text
    notice = (await data(api, "GET", "/notifications"))[0]
    assert (notice["title"], notice["time"], notice["unread"]) == (title, "Just now", True)
    await data(api, "POST", f"/notifications/{notice['id']}/read")
    assert (await data(api, "GET", "/notifications"))[0]["unread"] is False
    async with seeded_db.sessions() as db:
        packs = select(func.count()).select_from(m.ReteachPack)
        assert await db.scalar(packs.where(m.ReteachPack.test_id == TEST)) == 1


async def test_another_persons_notice_does_not_exist(
    api: AsyncClient, deps: Deps, sign_in_as: SignInAs
) -> None:
    await generate(api, deps)
    mine = (await data(api, "GET", "/notifications"))[0]["id"]

    other = await sign_in_as("newTeacher")

    assert mine not in [n["id"] for n in await data(other, "GET", "/notifications")]
    assert (await other.post(f"{API}/notifications/{mine}/read")).status_code == 404


class WrongFor(FakePackWriter):
    """Gives a wrong answer, or a made-up move, for the first `times` drafts."""

    def __init__(self, times: int, *, move: bool = False) -> None:
        self.times, self.move = times, move
        self.asked: list[Sequence[str]] = []

    async def draft(self, brief: Brief, problems: Sequence[str] = ()) -> PackDraft:
        self.asked.append(problems)
        good = await super().draft(brief, problems)
        if len(self.asked) <= self.times:
            if self.move:
                good.lesson_plan[0].move = "Just tell them"
            else:
                good.groups[0].items[0].answer = "2/6"
        return good


async def test_a_wrong_answer_is_asked_again(api: AsyncClient, deps: Deps) -> None:
    writer = WrongFor(1)

    pack = await generate(api, replace(deps, writer=lambda _: writer))

    assert len(writer.asked) == 2 and "2/6" in writer.asked[1][0]
    assert "needsReview" not in str(pack)


async def test_an_answer_wrong_twice_is_marked_for_the_teacher(
    api: AsyncClient, deps: Deps
) -> None:
    writer = WrongFor(2)

    pack = await generate(api, replace(deps, writer=lambda _: writer))

    items = [i for w in pack["worksheets"] for i in w["items"]]
    assert [i["answer"] for i in items if i.get("needsReview")] == ["2/6"]


async def test_a_made_up_move_twice_fails_and_can_be_tried_again(
    api: AsyncClient, deps: Deps
) -> None:
    await data(api, "POST", f"/reteach/{TEST}:generate")
    with pytest.raises(ValueError, match="Just tell them"):
        await write_pack(replace(deps, writer=lambda _: WrongFor(2, move=True)), TEST, ME)
    await mark_failed(deps, TEST)
    assert await status(api) == "failed"

    pack = await generate(api, deps)

    assert pack["groups"]


async def test_moving_a_student(api: AsyncClient, deps: Deps) -> None:
    pack = await generate(api, deps)
    first, second, secure = pack["groups"][0], pack["groups"][1], pack["groups"][-1]
    student = first["studentIds"][0]

    async def move(student_id: str, to: str) -> int:
        body = {"studentId": student_id, "toGroupId": to}
        return (await api.patch(f"{API}/reteach/{TEST}/groups", json=body)).status_code

    assert await move(student, second["id"]) == 200
    assert await move(student, secure["id"]) == 409  # still holds a misconception
    assert await move(secure["studentIds"][0], first["id"]) == 200
    assert await move("7B-01", first["id"]) == 404
    assert await move(student, "g-none") == 404
    saved = await data(api, "GET", f"/reteach/{TEST}")
    where = [g["id"] for g in saved["groups"] if student in g["studentIds"]]
    assert where == [second["id"]]


async def test_rewording_is_saved_and_drops_the_old_bangla(
    api: AsyncClient, deps: Deps, seeded_db: Database
) -> None:
    pack = await generate(api, deps)
    bangla = await data(api, "POST", f"/reteach/{TEST}/rewrite-bn")
    steps = pack["lessonPlan"]
    steps[0]["title"] = "My own start"

    changed = await data(api, "PATCH", f"/reteach/{TEST}", {"lessonPlan": steps})
    too_few = await api.patch(f"{API}/reteach/{TEST}", json={"lessonPlan": steps[1:]})

    assert set(bangla["groups"]) == {g["id"] for g in pack["groups"]}
    assert changed["lessonPlan"][0]["title"] == "My own start"
    assert changed["worksheets"] == pack["worksheets"]
    assert too_few.status_code == 409
    async with seeded_db.sessions() as db:
        row = (
            await db.execute(select(m.ReteachPack).where(m.ReteachPack.test_id == TEST))
        ).scalar_one()
        assert (row.version, row.bn_text) == (2, None)


class Unhelpful(FakePackWriter):
    async def bangla(self, pack: ReteachText, problems: Sequence[str] = ()) -> ReteachText:
        raise AIUnavailable("busy")


async def test_a_failed_rewrite_is_a_clear_error(
    api: AsyncClient, deps: Deps, api_app: Any
) -> None:
    await generate(api, deps)
    api_app.state.deps = replace(deps, writer=lambda _: Unhelpful())

    res = await api.post(f"{API}/reteach/{TEST}/rewrite-bn")

    assert (res.status_code, res.json()["error"]["code"]) == (503, "ai_unavailable")


async def test_a_test_that_is_not_read_yet_has_no_pack(api: AsyncClient, deps: Deps) -> None:
    new = await data(api, "POST", "/tests", {"sectionId": "7A", "topic": "fractions"})

    assert (await api.post(f"{API}/reteach/{new['id']}:generate")).status_code == 409
