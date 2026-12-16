"""A school's figures. The heavy ones come from the views in db/views.py, worked out each night."""

from datetime import date
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

TREND_MONTHS = 6
TOP = 5

_RATES = text("""
    select v.section_id, s.class_level || s.section as section_name, s.class_level, v.topic, v.rate
    from mv_section_topic v join sections s on s.id = v.section_id
    where v.school_id = :school_id
    order by s.class_level, s.section, v.topic
""")
_TREND = text("""
    select month, misconception_rate, practice_hours, rechecks_run from mv_school_monthly
    where school_id = :school_id order by month desc limit :months
""")
_PRACTICE = text("""
    select teacher_id, round(sum(minutes) / 60.0, 1)::float as hours, sum(sessions)::int as sessions
    from mv_teacher_practice where school_id = :school_id and month >= :since group by 1
""")
_TESTS = text("""
    select count(*)::int as tests from diagnostics
    where school_id = :school_id and kind = 'check' and status = 'completed' and date >= :first_day
""")
_CLEARED = text("""
    select coalesce(round(100.0 * sum(jsonb_array_length(r->'clearedStudentIds'))
                          / nullif(sum((r->>'before')::int), 0)), 0)::int as rate
    from rechecks, jsonb_array_elements(results) r
    where school_id = :school_id and status = 'results-in'
""")
_TOP = text("""
    select x.misconception_id, count(distinct d.section_id)::int as sections_seen
    from misconception_matches x join diagnostics d on d.id = x.diagnostic_id
    where d.school_id = :school_id and d.kind = 'check' and d.status = 'completed'
    group by 1 order by 2 desc, count(*) desc, 1 limit :top
""")


async def figures(db: AsyncSession, school_id: str, today: date) -> dict[str, Any]:
    """Since 1 January where a figure is for the school year. No student appears in any of it."""
    new_year = today.replace(month=1, day=1)

    async def rows(query: Any, **params: object) -> list[dict[str, Any]]:
        found = await db.execute(query, {"school_id": school_id, **params})
        return [dict(r) for r in found.mappings()]

    return {
        "misconception_rates": await rows(_RATES),
        "monthly_trend": (await rows(_TREND, months=TREND_MONTHS))[::-1],
        "practice": {r["teacher_id"]: r for r in await rows(_PRACTICE, since=f"{new_year:%Y-%m}")},
        "tests_this_term": (await rows(_TESTS, first_day=new_year))[0]["tests"],
        "average_clear_rate": (await rows(_CLEARED))[0]["rate"],
        "top_misconceptions": await rows(_TOP, top=TOP),
    }
