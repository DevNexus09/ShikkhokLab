"""The figures behind the principal's and teachers' dashboards, worked out once a night. Alembic
does not track materialized views, so the migration and the tests both create them from here."""

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

# One row per student per finished test, with whether they hold any misconception.
_SAT = """
    select d.id, d.school_id, d.section_id, d.topic, d.date,
           exists (
               select from misconception_matches x
               where x.diagnostic_id = d.id and x.student_id = a.student_id
           ) as holds
    from diagnostics d
    join (select distinct diagnostic_id, student_id from student_answers) a
      on a.diagnostic_id = d.id
    where d.status = 'completed' and d.kind = 'check'
"""
_RATE = "round(100.0 * count(*) filter (where holds) / count(*), 1)::float"

VIEWS = {
    # S608: nothing here comes from outside.
    "mv_school_monthly": f"""
        with sat as ({_SAT}),
        rates as (
            select school_id, to_char(date, 'YYYY-MM') as month, {_RATE} as rate
            from sat group by 1, 2
        ),
        done as (
            select school_id, to_char(date, 'YYYY-MM') as month, count(*)::int as runs
            from rechecks where status = 'results-in' group by 1, 2
        ),
        taught as (
            select school_id, to_char(date, 'YYYY-MM') as month,
                   round(sum(duration_sec) / 3600.0, 1)::float as hours
            from practice_sessions where coach_status = 'ready' group by 1, 2
        )
        select school_id, month, coalesce(rate, 0) as misconception_rate,
               coalesce(runs, 0) as rechecks_run, coalesce(hours, 0) as practice_hours
        from rates
        full join done using (school_id, month)
        full join taught using (school_id, month)
    """,  # noqa: S608
    "mv_teacher_practice": """
        select school_id, teacher_id, to_char(date, 'YYYY-MM') as month, count(*)::int as sessions,
               round(sum(duration_sec) / 60.0)::int as minutes,
               round(avg((coach_score->>'overall')::numeric), 1)::float as avg_score
        from practice_sessions where coach_status = 'ready' group by 1, 2, 3
    """,
    # A class's newest test in a topic says where it stands now.
    "mv_section_topic": f"""
        with sat as ({_SAT}),
        newest as (
            select distinct on (section_id, topic) id
            from sat order by section_id, topic, date desc, id desc
        )
        select school_id, section_id, topic, {_RATE} as rate
        from sat join newest using (id) group by 1, 2, 3
    """,  # noqa: S608
}
CREATE = [f"create materialized view {name} as {query}" for name, query in VIEWS.items()]
DROP = [f"drop materialized view if exists {name}" for name in VIEWS]


async def refresh(db: AsyncSession) -> None:
    for name in VIEWS:
        await db.execute(text(f"refresh materialized view {name}"))  # nosemgrep
