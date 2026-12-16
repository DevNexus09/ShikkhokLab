from typing import Literal

from app.schemas.base import RubricKey, Schema, Topic


class ClassTrendPoint(Schema):
    week: str
    section: str
    rate: float
    source: Literal["diagnostic", "re-check", "exit slips"]


class MoveStat(Schema):
    id: str
    label: str
    tried: int
    worked: int


class RubricLabel(Schema):
    key: RubricKey
    label: str


class RubricScores(Schema):
    questions: float
    inclusion: float
    cleared: float
    checking: float
    clarity: float


class RubricBySession(Schema):
    session: str
    date: str
    scores: RubricScores


class QuietShare(Schema):
    session: str
    to_quiet: int
    questions: int


class TeacherDashboard(Schema):
    session_count: int
    practice_minutes: int
    average_score: float
    score_delta: float
    cleared_this_month: int
    rubric: list[RubricLabel]
    rubric_by_session: list[RubricBySession]
    class_trend: list[ClassTrendPoint]
    moves: list[MoveStat]
    quiet_share: list[QuietShare]


class MonthRate(Schema):
    month: str
    rate: float


class PrincipalSummary(Schema):
    active_teachers: int
    teacher_count: int
    new_teacher_avg_hours: float
    new_teacher_avg_sessions: float
    target_sessions: int
    target_hours: float
    average_reduction: float
    rechecks_completed: int
    trained_share: int
    rates_before: MonthRate
    rates_after: MonthRate


class SectionTopicRate(Schema):
    section_id: str
    section_name: str | None = None  # left out when the id already reads like "7A"
    class_level: int
    topic: Topic
    rate: float


class PracticeHours(Schema):
    teacher_id: str
    teacher_name: str
    is_new_teacher: bool
    hours: float
    sessions: int


class MonthlyTrend(Schema):
    month: str
    misconception_rate: float
    practice_hours: float
    rechecks_run: int


class TopMisconception(Schema):
    misconception_id: str
    sections_seen: int


class PrincipalStats(Schema):
    school_name: str
    teacher_count: int
    section_count: int
    student_count: int
    tests_this_term: int
    average_clear_rate: float
    misconception_rates: list[SectionTopicRate]
    practice_hours: list[PracticeHours]
    monthly_trend: list[MonthlyTrend]
    top_misconceptions: list[TopMisconception]
