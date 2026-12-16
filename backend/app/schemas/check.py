from typing import Literal

from app.schemas.bank import Misconception
from app.schemas.base import Schema, Topic
from app.schemas.school import ClassSection, Student


class PredictedWrongAnswer(Schema):
    misconception_id: str
    answer: str


class DiagnosticQuestion(Schema):
    number: int
    prompt: str
    prompt_bn: str
    correct_answer: str
    predicted: list[PredictedWrongAnswer]


class StudentAnswer(Schema):
    student_id: str
    question_number: int
    answer: str
    correct: bool
    confidence: Literal["high", "low"]


class MatchEvidence(Schema):
    question_number: int
    student_answer: str
    predicted_answer: str


class MisconceptionMatch(Schema):
    student_id: str
    misconception_id: str
    strength: Literal["strong", "possible"]
    evidence: list[MatchEvidence]


class LowConfidenceRead(Schema):
    student_id: str
    question_number: int
    read_as: str
    alternatives: list[str]
    reason: str
    has_photo: bool | None = None  # true = GET /tests/{id}/crops/... shows the answer box


class UnmatchedCluster(Schema):
    id: str
    question_number: int
    answer: str
    student_ids: list[str]
    note: str
    suggested_name: str | None = None
    bank_entry_id: str | None = None  # set once the teacher has named it


TestStatus = Literal["completed", "processing", "draft", "failed"]


class DiagnosticTest(Schema):
    id: str
    title: str
    topic: Topic
    section_id: str
    date: str
    status: TestStatus
    sheets_uploaded: int
    questions: list[DiagnosticQuestion]
    answers: list[StudentAnswer]
    matches: list[MisconceptionMatch]
    low_confidence: list[LowConfidenceRead]
    unmatched_clusters: list[UnmatchedCluster]
    recheck_id: str | None = None
    recheck_of: str | None = None  # for a re-check's own sheets: the test it repeats


class TestSummary(Schema):
    id: str
    title: str
    topic: Topic
    section_id: str
    section_name: str
    date: str
    status: TestStatus
    sheets_uploaded: int
    student_count: int
    average_score: int
    top_misconception_id: str | None = None
    top_misconception_title: str | None = None
    top_misconception_count: int
    has_recheck: bool


class MisconceptionSummary(Schema):
    misconception: Misconception
    count: int
    students: list[Student]


class CheckResults(Schema):
    test: DiagnosticTest
    section: ClassSection
    average_score: int
    summary: list[MisconceptionSummary]
    secure_students: list[Student]
