"""All tables. Importing this package registers every model on Base.metadata (for Alembic)."""

from app.db.models.auth import (
    AuditLog,
    AuthSession,
    Consent,
    OtpCode,
    PasswordReset,
    RateLimit,
)
from app.db.models.bank import Misconception, Persona
from app.db.models.check import (
    AnswerSheet,
    Diagnostic,
    JobEvent,
    LowConfidenceRead,
    MisconceptionMatch,
    Question,
    StudentAnswer,
    UnmatchedCluster,
)
from app.db.models.content import AiCall, AppContent, Notification, SchoolSnapshot, SheetTemplate
from app.db.models.ops import FeedbackReport, IdempotencyKey, LabelledAnswer, PlatformAdmin
from app.db.models.people import Invite, Membership, School, Section, Student, User
from app.db.models.practise import (
    KeyMoment,
    KnowledgeEvent,
    MentorComment,
    PracticeSession,
    TranscriptTurn,
)
from app.db.models.prove import ReCheck, ReteachPack

__all__ = [
    "AiCall",
    "AnswerSheet",
    "AppContent",
    "AuditLog",
    "AuthSession",
    "Consent",
    "Diagnostic",
    "FeedbackReport",
    "IdempotencyKey",
    "Invite",
    "JobEvent",
    "KeyMoment",
    "KnowledgeEvent",
    "LabelledAnswer",
    "LowConfidenceRead",
    "Membership",
    "MentorComment",
    "Misconception",
    "MisconceptionMatch",
    "Notification",
    "OtpCode",
    "PasswordReset",
    "Persona",
    "PlatformAdmin",
    "PracticeSession",
    "Question",
    "RateLimit",
    "ReCheck",
    "ReteachPack",
    "School",
    "SchoolSnapshot",
    "Section",
    "SheetTemplate",
    "Student",
    "StudentAnswer",
    "TranscriptTurn",
    "UnmatchedCluster",
    "User",
]
