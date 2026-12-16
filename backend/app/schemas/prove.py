from typing import Literal

from app.schemas.bank import Misconception
from app.schemas.base import Schema
from app.schemas.check import DiagnosticQuestion, TestSummary
from app.schemas.school import ClassSection, Student


class ReCheckResult(Schema):
    misconception_id: str
    before: int
    after: int
    cleared_student_ids: list[str]
    still_holding_student_ids: list[str]
    new_student_ids: list[str]


class ReCheck(Schema):
    id: str
    test_id: str
    sheets_id: str | None = None  # the test its own sheets are printed and read as
    date: str
    status: Literal["not-printed", "printed", "results-in"]
    questions: list[DiagnosticQuestion]
    students_checked: int
    average_score_before: int
    average_score_after: int
    results: list[ReCheckResult]


class ReCheckRow(Schema):
    recheck: ReCheck
    test: TestSummary


class ReCheckDraft(Schema):
    test: TestSummary
    section: ClassSection
    misconceptions: list[Misconception]
    questions: list[DiagnosticQuestion]


class StudentMovement(Schema):
    student: Student
    misconception_id: str
    status: Literal["cleared", "still", "new"]


class ProveResults(Schema):
    recheck: ReCheck
    test: TestSummary
    misconceptions: list[Misconception]
    movements: list[StudentMovement]


class StudentGroup(Schema):
    id: str
    name: str
    misconception_id: str | None  # null = the "secure" group
    student_ids: list[str]
    focus: str
    activity: str


class GroupTask(Schema):
    group_id: str | None  # null = the whole class
    task: str


class LessonPlanStep(Schema):
    id: str
    start_min: int
    end_min: int
    title: str
    move: str
    description: str
    teacher_says: str | None = None
    tasks: list[GroupTask]
    materials: list[str]


class WorksheetItem(Schema):
    prompt: str
    answer: str
    needs_review: bool | None = None  # the answer could not be checked by code


class Worksheet(Schema):
    id: str
    group_id: str
    title: str
    instructions: str
    items: list[WorksheetItem]
    stretch: WorksheetItem | None = None


class GroupText(Schema):
    focus: str
    activity: str


class WorksheetText(Schema):
    title: str
    instructions: str


class ReteachText(Schema):
    lesson_plan: list[LessonPlanStep]
    groups: dict[str, GroupText]
    worksheets: dict[str, WorksheetText]


class ReteachPack(Schema):
    id: str
    test_id: str
    title: str
    created_at: str
    groups: list[StudentGroup]
    lesson_plan: list[LessonPlanStep]
    worksheets: list[Worksheet]


class PackStatus(Schema):
    status: Literal["none", "generating", "ready", "failed"]


class PackEdit(Schema):
    """What the teacher may change by hand. Left out = unchanged."""

    lesson_plan: list[LessonPlanStep] | None = None
    worksheets: list[Worksheet] | None = None


class GroupMove(Schema):
    student_id: str
    to_group_id: str


class NewReCheck(Schema):
    test_id: str
    misconception_ids: list[str] | None = None  # left out = everything the test found
