"""What Sathi may look up: thin wrappers over the services, which check role and owner again.
Results hold counts and class names only. Names of students a teacher asks for are put under the
answer by `Found`, and never pass through Claude."""

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.sathi import NoInput, Tool, ToolInput
from app.authz import TEACHERS
from app.db.session import Database
from app.deps import CurrentUser, not_found
from app.errors import AppError
from app.schemas.sathi import SathiAction, SathiCitation, SathiConfirm, SathiRun
from app.services import check, dashboards, mentor, practise, prove, reteach

Task = Literal["share_session", "create_recheck", "generate_pack"]


class TestId(ToolInput):
    test_id: str


class SessionId(ToolInput):
    session_id: str


class EntryId(ToolInput):
    misconception_id: str | None = None


class Holders(ToolInput):
    test_id: str
    misconception_id: str
    after_recheck: bool = False


class Proposal(ToolInput):
    task: Task
    target_id: str


@dataclass
class Found:
    """What the lookups add to the message besides its text."""

    citations: dict[str, SathiCitation] = field(default_factory=dict)
    students: list[str] = field(default_factory=list)
    confirm: SathiConfirm | None = None

    def cite(self, label: str, to: str) -> None:
        self.citations.setdefault(to, SathiCitation(label=label, to=to))


def _json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False)


class Lookups:
    def __init__(self, database: Database, user: CurrentUser, found: Found) -> None:
        self._database = database
        self._user = user
        self._found = found

    async def list_tests(self, db: AsyncSession, _: NoInput) -> str:
        tests = await check.tests(db, self._user)
        self._found.cite("Class tests", "/app/check")
        return _json(
            [
                {
                    "test_id": t.id,
                    "class": t.section_name,
                    "title": t.title,
                    "date": t.date,
                    "status": t.status,
                    "students_in_class": t.student_count,
                    "sheets_read": t.sheets_uploaded,
                    "average_score_percent": t.average_score,
                    "most_common": t.top_misconception_title,
                    "most_common_students": t.top_misconception_count,
                    "has_recheck": t.has_recheck,
                }
                for t in tests
            ]
        )

    async def get_check_results(self, db: AsyncSession, given: TestId) -> str:
        results = await check.check_results(db, self._user, given.test_id)
        self._found.cite(
            f"{results.section.name}: {results.test.title}", f"/app/check/{given.test_id}"
        )
        return _json(
            {
                "class": results.section.name,
                "title": results.test.title,
                "date": results.test.date,
                "average_score_percent": results.average_score,
                "students_checked": len({a.student_id for a in results.test.answers}),
                "misconceptions": [
                    {
                        "misconception_id": s.misconception.id,
                        "title": s.misconception.title.en,
                        "students": s.count,
                    }
                    for s in results.summary
                ],
                "students_with_none": len(results.secure_students),
                "answers_to_check_by_hand": len(results.test.low_confidence),
            }
        )

    async def get_prove_results(self, db: AsyncSession, given: TestId) -> str:
        results = await prove.prove_results(db, self._user, given.test_id)
        titles = {e.id: e.title.en for e in results.misconceptions}
        self._found.cite(f"{results.test.section_name} re-check", f"/app/prove/{given.test_id}")
        return _json(
            {
                "class": results.test.section_name,
                "title": results.test.title,
                "date": results.recheck.date,
                "students_checked": results.recheck.students_checked,
                "average_score_before_percent": results.recheck.average_score_before,
                "average_score_after_percent": results.recheck.average_score_after,
                "misconceptions": [
                    {
                        "misconception_id": r.misconception_id,
                        "title": titles.get(r.misconception_id, r.misconception_id),
                        "students_before": r.before,
                        "students_after": r.after,
                        "newly_holding": len(r.new_student_ids),
                    }
                    for r in results.recheck.results
                ],
            }
        )

    async def show_students(self, db: AsyncSession, given: Holders) -> str:
        if given.after_recheck:
            proved = await prove.prove_results(db, self._user, given.test_id)
            names = [
                m.student.name
                for m in proved.movements
                if m.misconception_id == given.misconception_id and m.status != "cleared"
            ]
            self._found.cite(f"{proved.test.section_name} re-check", f"/app/prove/{given.test_id}")
        else:
            results = await check.check_results(db, self._user, given.test_id)
            names = [
                s.name
                for row in results.summary
                if row.misconception.id == given.misconception_id
                for s in row.students
            ]
            self._found.cite(
                f"{results.section.name}: {results.test.title}", f"/app/check/{given.test_id}"
            )
        self._found.students = list(dict.fromkeys([*self._found.students, *names]))
        return _json({"students": len(names), "shown_to_the_teacher_under_your_answer": True})

    async def list_sessions(self, db: AsyncSession, _: NoInput) -> str:
        if self._user.role == "mentor":
            found = [i.session for i in await mentor.inbox(db, self._user)]
            self._found.cite("Mentor inbox", "/app/mentor")
        else:
            found = await practise.sessions(db, self._user)
            self._found.cite("Practice sessions", "/app/practise")
        return _json(
            [
                {
                    "session_id": s.id,
                    "title": s.title,
                    "date": s.date,
                    "minutes": round(s.duration_sec / 60),
                    "coach_score_of_5": s.overall,
                    "misconceptions": s.misconception_ids,
                    "simulated_students_who_cleared": s.cleared_count,
                    "mentor": s.mentor_status,
                }
                for s in found
            ]
        )

    async def get_session_summary(self, db: AsyncSession, given: SessionId) -> str:
        s = await practise.session(db, self._user, given.session_id)
        page = "/app/mentor/review" if self._user.role == "mentor" else "/app/practise/feedback"
        self._found.cite(s.title, f"{page}/{s.id}")
        return _json(
            {
                "title": s.title,
                "date": s.date,
                "coach_score_of_5": s.coach_score.overall,
                "marks": [
                    {"area": i.label, "score": i.score, "comment": i.comment}
                    for i in s.coach_score.items
                ],
                "strength": s.coach_score.strength,
                "next_step": s.coach_score.next_step,
                "key_moments": [k.title for k in s.key_moments],
                "mentor": s.mentor_status,
            }
        )

    async def get_bank_entry(self, db: AsyncSession, given: EntryId) -> str:
        if given.misconception_id is None:
            entries = await check.bank_entries(db, self._user)
            self._found.cite("Misconception Bank", "/app/bank")
            return _json([{"misconception_id": e.id, "title": e.title.en} for e in entries])
        e = await check.bank_entry(db, self._user, given.misconception_id)
        self._found.cite(f"{e.id} {e.title.en}", f"/app/bank/{e.id}")
        return _json(
            {
                "misconception_id": e.id,
                "title": e.title.en,
                "what_students_think": e.description,
                "example": e.example_item,
                "wrong_answer": e.example_wrong_answer,
                "right_answer": e.example_correct_answer,
                "clearing_moves": [
                    {"title": c.title, "how": c.description, "example": c.example}
                    for c in e.clearing_moves
                ],
            }
        )

    async def get_school_summary(self, db: AsyncSession, _: NoInput) -> str:
        stats = await dashboards.principal_stats(db, self._user)
        summary = await dashboards.principal_summary(db, self._user)
        self._found.cite("School dashboard", "/app/principal")
        return _json(
            {
                "teachers": stats.teacher_count,
                "classes": stats.section_count,
                "students": stats.student_count,
                "class_tests": stats.tests_this_term,
                "cleared_at_recheck_percent": stats.average_clear_rate,
                "teachers_who_practised": summary.active_teachers,
                "practice_sessions_wanted_per_teacher": summary.target_sessions,
                "teachers_at_that_number_percent": summary.trained_share,
                "new_teachers_average_practice_hours": summary.new_teacher_avg_hours,
                "students_with_a_misconception": [
                    {
                        "class": r.section_name or r.section_id,
                        "topic": r.topic,
                        "percent": r.rate,
                    }
                    for r in stats.misconception_rates
                ],
                "by_month": [
                    {
                        "month": t.month,
                        "students_with_a_misconception_percent": t.misconception_rate,
                        "practice_hours": t.practice_hours,
                        "rechecks": t.rechecks_run,
                    }
                    for t in stats.monthly_trend
                ],
                "most_common_misconceptions": [
                    {"misconception_id": t.misconception_id, "classes": t.sections_seen}
                    for t in stats.top_misconceptions
                ],
            }
        )

    async def propose_action(self, db: AsyncSession, given: Proposal) -> str:
        """Checks that it can be done and shows a button. Nothing is ever done here."""
        self._found.confirm = await self._confirm(db, given)
        return _json({"button_shown": True, "done": False})

    async def _confirm(self, db: AsyncSession, given: Proposal) -> SathiConfirm:
        run = SathiRun(task=given.task, id=given.target_id)
        if given.task == "share_session":
            session = await practise.session(db, self._user, given.target_id)
            if session.mentor_status != "not-shared":
                raise AppError(409, "already_shared", "This session is already shared.")
            return SathiConfirm(
                prompt=f"Share “{session.title}” with your mentor?",
                working="Sharing…",
                done="Shared with your mentor.",
                action=SathiAction(
                    label="Open the session", to=f"/app/practise/feedback/{session.id}"
                ),
                run=run,
            )
        test = next((t for t in await check.tests(db, self._user) if t.id == given.target_id), None)
        if test is None:
            raise not_found("Test", given.target_id)
        if test.status != "completed":
            raise AppError(409, "not_checked", "This test's answer sheets are not read yet.")
        name = f"{test.section_name} {test.topic}"
        if given.task == "create_recheck":
            return SathiConfirm(
                prompt=f"Create a re-check for {name}?",
                working="Creating the re-check…",
                done="The re-check is ready to print.",
                action=SathiAction(label="Open re-checks", to="/app/prove"),
                run=run,
            )
        if (await reteach.status(db, self._user, test.id)).status == "ready":
            raise AppError(409, "already_ready", "This test already has a reteach pack.")
        return SathiConfirm(
            prompt=f"Write a reteach pack for {name}?",
            working="Writing the pack. This can take a minute…",
            done="The reteach pack is ready.",
            action=SathiAction(label="Open the pack", to=f"/app/reteach/{test.id}"),
            run=run,
        )

    def _tool[I: ToolInput](
        self,
        name: str,
        description: str,
        given: type[I],
        look: Callable[[AsyncSession, I], Awaitable[str]],
    ) -> Tool:
        async def run(value: I) -> str:
            async with self._database.sessions() as db:  # held for this one lookup only
                return await look(db, value)

        return Tool(name, description, given, run)

    def tools(self) -> list[Tool]:
        """Chosen by role before Claude is asked. Principals get nothing about single students."""
        bank = self._tool(
            "get_bank_entry",
            "One misconception from the bank: what students think, an example, and the teaching "
            "moves that clear it. Leave misconception_id out to list every id and title.",
            EntryId,
            self.get_bank_entry,
        )
        if self._user.role == "principal":
            return [
                self._tool(
                    "get_school_summary",
                    "The school's figures as of last night: classes, tests, how many percent of "
                    "each class hold a misconception, practice hours, re-checks and trends.",
                    NoInput,
                    self.get_school_summary,
                ),
                bank,
            ]
        sessions = [
            self._tool(
                "list_sessions",
                "Practice lessons with the simulated students, newest first: date, length, coach "
                "score, and whether the mentor has reviewed them.",
                NoInput,
                self.list_sessions,
            ),
            self._tool(
                "get_session_summary",
                "The coach's marks and comments for one practice lesson.",
                SessionId,
                self.get_session_summary,
            ),
            bank,
        ]
        if self._user.role not in TEACHERS:
            return sessions
        return [
            self._tool(
                "list_tests",
                "The teacher's class tests, newest first. Start here to find a test_id.",
                NoInput,
                self.list_tests,
            ),
            self._tool(
                "get_check_results",
                "How many students of a tested class hold each misconception.",
                TestId,
                self.get_check_results,
            ),
            self._tool(
                "get_prove_results",
                "Before and after for a test whose re-check is done. Takes the first test's id.",
                TestId,
                self.get_prove_results,
            ),
            self._tool(
                "show_students",
                "Lists under your answer, for the teacher only, the names of the students who hold "
                "a misconception. You get only how many there are. Set after_recheck to true for "
                "those who still hold it after the re-check.",
                Holders,
                self.show_students,
            ),
            *sessions,
            self._tool(
                "propose_action",
                "Shows a button that does one thing once the teacher presses it: share_session "
                "(target: a session_id), create_recheck or generate_pack (target: a test_id).",
                Proposal,
                self.propose_action,
            ),
        ]
