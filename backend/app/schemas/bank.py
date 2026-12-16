from typing import Literal

from app.schemas.base import Bilingual, PersonaId, Schema, Topic

TeachingMoveKind = Literal[
    "concrete-model",
    "counter-example",
    "student-explains",
    "number-line",
    "estimation",
    "peer-discussion",
]


class TeachingMove(Schema):
    kind: TeachingMoveKind
    title: str
    description: str
    example: str


class NctbLink(Schema):
    class_level: Literal[7]  # the frontend type allows Class 7 only, for now
    chapter: str
    learning_outcome: str


class AiStudentBehaviour(Schema):
    says: Bilingual
    insists_when: str
    convinced_by: str


class Misconception(Schema):
    id: str
    title: Bilingual
    topic: Topic
    description: str
    detection_rule: str
    example_item: str
    example_wrong_answer: str
    example_correct_answer: str
    ai_behaviour: AiStudentBehaviour
    clearing_moves: list[TeachingMove]
    nctb: NctbLink
    prevalence: float


class BankSighting(Schema):
    test_id: str
    title: str
    section_name: str
    date: str
    count: int
    student_count: int


class BilingualLine(Bilingual):
    context: str


class Persona(Schema):
    id: PersonaId
    name: Bilingual
    archetype: str
    color: str
    avatar_description: str
    voice_note: str
    traits: list[str]
    speaks_when: str
    default_misconceptions: list[str]
    sample_lines: list[BilingualLine]
