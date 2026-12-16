from typing import Literal

from pydantic import Field

from app.schemas.base import Bilingual, PersonaId, RubricKey, Schema, Topic

Speaker = Literal["teacher", "rafi", "mitu", "sabbir", "nusrat", "tanvir"]
Score = Literal[1, 2, 3, 4, 5]
MentorStatus = Literal["not-shared", "pending", "reviewed"]
Mode = Literal["voice", "text"]


class TranscriptTurn(Schema):
    id: str
    t: int
    speaker: Speaker
    bn: str
    en: str
    misconception_id: str | None = None


class KnowledgeStateEvent(Schema):
    t: int
    persona_id: PersonaId
    misconception_id: str
    change: Literal["surfaced", "reinforced", "wavering", "cleared"]
    cause: str


class RubricEvidence(Schema):
    t: int
    quote: str


class RubricItem(Schema):
    key: RubricKey
    label: str
    score: Score
    comment: str
    evidence: list[RubricEvidence]


class CoachScore(Schema):
    overall: float
    items: list[RubricItem]
    strength: str
    next_step: str


class KeyMoment(Schema):
    id: str
    t: int
    type: Literal["breakthrough", "missed-chance", "good-question", "left-out"]
    title: str
    description: str
    turn_id: str


class MentorComment(Schema):
    id: str
    session_id: str
    key_moment_id: str | None = None
    t: int | None = None
    mentor_id: str
    text: str
    created_at: str


class ScoreAdjustment(Schema):
    key: RubricKey
    score: Score
    reason: str


class MentorScore(Schema):
    session_id: str
    mentor_id: str
    agrees_with_coach: bool
    adjustments: list[ScoreAdjustment]
    overall_note: str


class PracticeSession(Schema):
    id: str
    title: str
    topic: Topic
    misconception_ids: list[str]
    based_on_test_id: str | None = None
    teacher_id: str
    date: str
    duration_sec: int
    mode: Mode
    persona_ids: list[PersonaId]
    transcript: list[TranscriptTurn]
    knowledge_events: list[KnowledgeStateEvent]
    coach_score: CoachScore
    key_moments: list[KeyMoment]
    mentor_status: MentorStatus
    mentor_comments: list[MentorComment]
    mentor_score: MentorScore | None = None


class SessionSummary(Schema):
    id: str
    title: str
    topic: Topic
    date: str
    duration_sec: int
    mode: Mode
    overall: float
    misconception_ids: list[str]
    cleared_count: int
    mentor_status: MentorStatus


class TrendPoint(Schema):
    date: str
    overall: float


class RubricAverage(Schema):
    key: RubricKey
    label: str
    average: float


class PracticeProgress(Schema):
    trend: list[TrendPoint]
    minutes_this_month: int
    month: str
    rubric: list[RubricAverage]


class MentorInboxItem(Schema):
    session: SessionSummary
    teacher_name: str
    shared_at: str
    note: str
    comment_count: int


class AgreementPoint(Schema):
    month: str
    percent: float


class MentorAgreement(Schema):
    percent: float
    reviews: int
    trend: list[AgreementPoint]


class ReadinessProgress(Schema):
    practice_minutes_this_month: int
    practice_minutes_goal: int
    scores: list[float]
    ready_at: float


ClassMove = Literal["ask-mitu", "model", "counter", "explain", "check"]


class TeacherLine(Schema):
    bn: str
    en: str
    move: ClassMove | None = None


class AutopilotLine(TeacherLine):
    at: float


class CueLines(Schema):
    """What a simulated student can say for each cue (TS: Partial<Record<SimCue, Bilingual[]>>)."""

    holds: list[Bilingual] | None = None
    stubborn: list[Bilingual] | None = None
    wavering: list[Bilingual] | None = None
    breakthrough: list[Bilingual] | None = None
    correct: list[Bilingual] | None = None
    why: list[Bilingual] | None = None
    joke: list[Bilingual] | None = None
    guess: list[Bilingual] | None = None
    repeat: list[Bilingual] | None = None


class PersonaLines(Schema):
    rafi: CueLines
    mitu: CueLines
    sabbir: CueLines
    nusrat: CueLines
    tanvir: CueLines


class MoveLines(Schema):
    """The teacher line for each teaching-move chip (TS: Record<ClassMove, TeacherLine>)."""

    ask_mitu: TeacherLine = Field(alias="ask-mitu")
    model: TeacherLine
    counter: TeacherLine
    explain: TeacherLine
    check: TeacherLine


class SimScript(Schema):
    lines: PersonaLines
    moves: MoveLines
    spoken: list[TeacherLine]
    autopilot: list[AutopilotLine]


class ShareRequest(Schema):
    note: str = Field(default="", max_length=500)


class MentorPin(Schema):
    t: int
    text: str


class MentorReviewRequest(Schema):
    scores: dict[RubricKey, Score]
    pins: list[MentorPin]
