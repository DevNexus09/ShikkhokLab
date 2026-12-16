"""Compares the coach with mentors (evaluation E3 in docs/PRODUCTION_PLAN.md). Costs real money:
one long call a lesson.

Takes the lessons that a mentor has reviewed, in schools that agreed to quality checks, marks them
again with the coach prompt in use, and compares each area with the mentor's mark.
Run: LLM_MODE=real ANTHROPIC_API_KEY=... uv run python -m app.ai.eval_coach [HOW_MANY, 50 at first]

shortcut: the plan asks for two mentors a lesson; the app keeps one review, so this compares with
one, ask a second mentor on paper when the result is close to the target.
"""

import asyncio
import sys
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.claude import AIUsage, build_client
from app.ai.coach import ClaudeCoach, Coach, Lesson
from app.config import get_settings
from app.db import models as m
from app.db.session import Database
from app.domain import rubric
from app.services.account import QUALITY_CHECKS
from app.services.coaching import lesson_of

# Targets from the plan.
MIN_WITHIN_ONE = 0.85
Pair = tuple[int, int]  # coach, mentor


@dataclass(frozen=True)
class Report:
    lessons: int
    pairs: Mapping[str, Sequence[Pair]]  # by rubric area
    wrong_quotes: int

    @property
    def within_one(self) -> float:
        every = [p for pairs in self.pairs.values() for p in pairs]
        return sum(abs(c - t) <= 1 for c, t in every) / len(every) if every else 0

    def mean_error(self, key: str) -> float:
        pairs = self.pairs[key]
        return sum(abs(c - t) for c, t in pairs) / len(pairs)

    @property
    def passed(self) -> bool:
        return self.within_one >= MIN_WITHIN_ONE and self.wrong_quotes == 0


def mentor_marks(row: m.PracticeSession) -> dict[str, int]:
    """A review stores only what the mentor changed; the rest they left as the coach had it."""
    assert row.coach_score and row.mentor_score
    marks = {item["key"]: item["score"] for item in row.coach_score["items"]}
    return marks | {a["key"]: a["score"] for a in row.mentor_score["adjustments"]}


async def reviewed(db: AsyncSession, limit: int) -> list[tuple[Lesson, dict[str, int]]]:
    rows = await db.execute(
        select(m.PracticeSession)
        .join(m.Consent, m.Consent.school_id == m.PracticeSession.school_id)
        .where(
            m.Consent.kind == QUALITY_CHECKS,
            m.PracticeSession.mentor_status == "reviewed",
            m.PracticeSession.mentor_score.is_not(None),
            m.PracticeSession.live.is_not(None),  # the sample school's lessons were never taught
        )
        .order_by(m.PracticeSession.created_at.desc())
        .limit(limit)
    )
    return [(await lesson_of(db, row), mentor_marks(row)) for row in list(rows.scalars())]


async def evaluate(lessons: Sequence[tuple[Lesson, Mapping[str, int]]], coach: Coach) -> Report:
    pairs: dict[str, list[Pair]] = {}
    wrong = 0
    for lesson, mentor in lessons:
        marks = await coach.mark(lesson)
        wrong += len(rubric.wrong_quotes(marks.items, lesson.turns))
        for item in marks.items:
            pairs.setdefault(item.key, []).append((item.score, mentor[item.key]))
    return Report(len(lessons), pairs, wrong)


async def main() -> None:
    settings = get_settings()
    if settings.llm_mode == "fake" or settings.anthropic_api_key is None:
        raise SystemExit("Set LLM_MODE=real and ANTHROPIC_API_KEY first.")
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 50
    database = Database(settings.database_url)
    async with database.sessions() as db:
        lessons = await reviewed(db, limit)
    await database.dispose()
    if not lessons:
        raise SystemExit("No reviewed lesson yet in a school that agreed to quality checks.")
    usages: list[AIUsage] = []

    async def record(usage: AIUsage) -> None:
        usages.append(usage)

    client = build_client(settings.llm_mode, settings.anthropic_api_key.get_secret_value())
    report = await evaluate(lessons, ClaudeCoach(client, record))
    areas = ", ".join(f"{key} {report.mean_error(key):.2f}" for key in report.pairs)
    print(  # CLI output
        f"Lessons marked: {report.lessons}\n"
        f"Within 1 of the mentor: {report.within_one:.1%} (target {MIN_WITHIN_ONE:.0%})\n"
        f"Average difference: {areas}\n"
        f"Quotes nobody said: {report.wrong_quotes} (target 0)\n"
        f"Cost: ${sum(u.cost_usd for u in usages):.2f}\n"
        f"{'PASSED' if report.passed else 'NOT PASSED'}"
    )


if __name__ == "__main__":
    asyncio.run(main())
