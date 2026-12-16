"""Dashboards (ports of getTeacherDashboard and getPrincipalSummary in mockApi.ts)."""

import csv
import io
from collections.abc import Sequence

from app.domain.numbers import js_round, mean, round1
from app.domain.practise import SECONDS_PER_MINUTE, oldest_first
from app.schemas.bank import Misconception
from app.schemas.dashboards import (
    ClassTrendPoint,
    MonthlyTrend,
    MonthRate,
    MoveStat,
    PrincipalStats,
    PrincipalSummary,
    QuietShare,
    RubricBySession,
    RubricLabel,
    RubricScores,
    TeacherDashboard,
)
from app.schemas.practise import PracticeSession
from app.schemas.prove import ReCheck


def cleared_since(rechecks: list[ReCheck], month: str) -> int:
    """Students who stopped holding a misconception in re-checks from `month` (YYYY-MM) on."""
    return sum(
        r.before - r.after
        for rc in rechecks
        if rc.status == "results-in" and rc.date >= month
        for r in rc.results
    )


def quiet_share(sessions: list[PracticeSession], quiet_name: str) -> list[QuietShare]:
    """Teacher questions per session, and how many named the quiet student."""
    rows = []
    for i, s in enumerate(sessions):
        questions = [t for t in s.transcript if t.speaker == "teacher" and "?" in t.en]
        rows.append(
            QuietShare(
                session=f"S{i + 1}",
                questions=len(questions),
                to_quiet=sum(quiet_name in t.en for t in questions),
            )
        )
    return rows


def teacher_dashboard(
    sessions: list[PracticeSession],
    rechecks: list[ReCheck],
    class_trend: list[ClassTrendPoint],
    moves: list[MoveStat],
    quiet_name: str,
) -> TeacherDashboard:
    ordered = oldest_first(sessions)
    scores = [s.coach_score.overall for s in ordered]
    return TeacherDashboard(
        session_count=len(ordered),
        practice_minutes=js_round(sum(s.duration_sec for s in ordered) / SECONDS_PER_MINUTE),
        average_score=round1(mean(scores)),
        score_delta=round1(scores[-1] - scores[-2]) if len(scores) > 1 else 0,
        cleared_this_month=cleared_since(rechecks, ordered[-1].date[:7]) if ordered else 0,
        rubric=[
            RubricLabel(key=i.key, label=i.label) for s in ordered[:1] for i in s.coach_score.items
        ],
        rubric_by_session=[
            RubricBySession(
                session=f"S{i + 1}",
                date=s.date,
                scores=RubricScores.model_validate({i.key: i.score for i in s.coach_score.items}),
            )
            for i, s in enumerate(ordered)
        ],
        class_trend=class_trend,
        moves=sorted(moves, key=lambda m: m.worked / m.tried, reverse=True),
        quiet_share=quiet_share(ordered, quiet_name),
    )


def principal_summary(
    stats: PrincipalStats, target_sessions: int, practice_minutes_goal: int
) -> PrincipalSummary:
    hours = stats.practice_hours
    fresh = [p for p in hours if p.is_new_teacher]
    trend = stats.monthly_trend or [
        MonthlyTrend(month="", misconception_rate=0, practice_hours=0, rechecks_run=0)
    ]
    first, last = trend[0], trend[-1]
    trained = sum(p.sessions >= target_sessions for p in hours)
    return PrincipalSummary(
        active_teachers=sum(p.sessions > 0 for p in hours),
        teacher_count=stats.teacher_count,
        new_teacher_avg_hours=round1(mean([p.hours for p in fresh])),
        new_teacher_avg_sessions=round1(mean([p.sessions for p in fresh])),
        target_sessions=target_sessions,
        target_hours=practice_minutes_goal / 60,
        average_reduction=stats.average_clear_rate,
        rechecks_completed=sum(m.rechecks_run for m in stats.monthly_trend),
        trained_share=js_round(trained / max(stats.teacher_count, 1) * 100),
        rates_before=MonthRate(month=first.month, rate=first.misconception_rate),
        rates_after=MonthRate(month=last.month, rate=last.misconception_rate),
    )


Row = Sequence[object]


def _cell(value: object) -> object:
    """A name that starts like a formula must not be run by the spreadsheet that opens the file."""
    return f"'{value}" if isinstance(value, str) and value[:1] in "=+-@\t\r" and value else value


def report_csv(stats: PrincipalStats, bank: dict[str, Misconception]) -> str:
    """One table after another, with an empty line between them."""
    tables: list[list[Row]] = [
        [
            ["School", stats.school_name],
            ["Teachers", stats.teacher_count],
            ["Classes", stats.section_count],
            ["Students", stats.student_count],
            ["Class tests", stats.tests_this_term],
            ["Cleared at re-check (%)", stats.average_clear_rate],
        ],
        [
            ["Class", "Topic", "Students with a misconception (%)"],
            *([r.section_name or r.section_id, r.topic, r.rate] for r in stats.misconception_rates),
        ],
        [
            ["Teacher", "New teacher", "Practice hours", "Sessions"],
            *(
                [p.teacher_name, "yes" if p.is_new_teacher else "no", p.hours, p.sessions]
                for p in stats.practice_hours
            ),
        ],
        [
            ["Month", "Students with a misconception (%)", "Practice hours", "Re-checks"],
            *(
                [m.month, m.misconception_rate, m.practice_hours, m.rechecks_run]
                for m in stats.monthly_trend
            ),
        ],
        [
            ["Most common misconceptions", "Seen in classes"],
            *(
                [
                    f"{t.misconception_id} {bank[t.misconception_id].title.en}"
                    if t.misconception_id in bank
                    else t.misconception_id,
                    t.sections_seen,
                ]
                for t in stats.top_misconceptions
            ),
        ],
    ]
    out = io.StringIO()
    writer = csv.writer(out)
    for table in tables:
        writer.writerows([_cell(c) for c in row] for row in table)
        writer.writerow([])
    return out.getvalue()
