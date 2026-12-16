"""Practice summaries (ports of summarizeSession, getPracticeProgress, getMentorInbox)."""

from datetime import date

from app.domain.numbers import js_round, mean, round1
from app.schemas.practise import (
    AgreementPoint,
    MentorAgreement,
    MentorInboxItem,
    PracticeProgress,
    PracticeSession,
    ReadinessProgress,
    RubricAverage,
    SessionSummary,
    TrendPoint,
)
from app.schemas.school import Teacher

SECONDS_PER_MINUTE = 60


def summarize_session(s: PracticeSession) -> SessionSummary:
    return SessionSummary(
        id=s.id,
        title=s.title,
        topic=s.topic,
        date=s.date,
        duration_sec=s.duration_sec,
        mode=s.mode,
        overall=s.coach_score.overall,
        misconception_ids=s.misconception_ids,
        cleared_count=sum(e.change == "cleared" for e in s.knowledge_events),
        mentor_status=s.mentor_status,
    )


def oldest_first(sessions: list[PracticeSession]) -> list[PracticeSession]:
    return sorted(sessions, key=lambda s: s.date)


def practice_progress(sessions: list[PracticeSession]) -> PracticeProgress:
    ordered = oldest_first(sessions)
    month = ordered[-1].date[:7] if ordered else ""
    items = [item for s in ordered for item in s.coach_score.items]
    keys = list(dict.fromkeys(item.key for item in items))
    rubric = []
    for key in keys:
        mine = [item for item in items if item.key == key]
        rubric.append(
            RubricAverage(
                key=key, label=mine[0].label, average=round1(mean([i.score for i in mine]))
            )
        )
    in_month = sum(s.duration_sec for s in ordered if s.date.startswith(month))
    return PracticeProgress(
        trend=[TrendPoint(date=s.date, overall=s.coach_score.overall) for s in ordered],
        minutes_this_month=js_round(in_month / SECONDS_PER_MINUTE),
        month=month,
        rubric=sorted(rubric, key=lambda r: r.average, reverse=True),
    )


def readiness(
    base: ReadinessProgress, sessions: list[PracticeSession], month: str
) -> ReadinessProgress:
    """`sessions` (oldest first) added to `base`; minutes count for `month` (YYYY-MM) only."""
    seconds = sum(s.duration_sec for s in sessions if s.date.startswith(month))
    return base.model_copy(
        update={
            "practice_minutes_this_month": base.practice_minutes_this_month
            + js_round(seconds / SECONDS_PER_MINUTE),
            "scores": [*base.scores, *(s.coach_score.overall for s in sessions)],
        }
    )


def mentor_inbox(
    sessions: list[PracticeSession], teachers: list[Teacher], notes: dict[str, str]
) -> list[MentorInboxItem]:
    """Shared sessions, newest first. `notes` holds each session's share note by session id."""
    names = {t.id: t.name for t in teachers}
    items = [
        MentorInboxItem(
            session=summarize_session(s),
            teacher_name=names.get(s.teacher_id, ""),
            shared_at=s.date,
            note=notes.get(s.id, ""),
            comment_count=len(s.mentor_comments),
        )
        for s in sessions
        if s.mentor_status != "not-shared"
    ]
    return sorted(items, key=lambda i: i.shared_at, reverse=True)


TREND_MONTHS = 6


def mentor_agreement(sessions: list[PracticeSession]) -> MentorAgreement:
    """% of the coach's marks that the mentor left unchanged, in all and by month of the lesson."""
    reviewed = [s for s in sessions if s.mentor_score]
    months: dict[str, list[PracticeSession]] = {}
    for s in sorted(reviewed, key=lambda s: s.date):
        months.setdefault(s.date[:7], []).append(s)
    return MentorAgreement(
        percent=_unchanged(reviewed),
        reviews=len(reviewed),
        trend=[
            AgreementPoint(
                month=date.fromisoformat(f"{month}-01").strftime("%b"), percent=_unchanged(those)
            )
            for month, those in list(months.items())[-TREND_MONTHS:]
        ],
    )


def _unchanged(reviewed: list[PracticeSession]) -> int:
    marks = sum(len(s.coach_score.items) for s in reviewed)
    changed = sum(len(s.mentor_score.adjustments) for s in reviewed if s.mentor_score)
    return js_round((marks - changed) / marks * 100) if marks else 0
