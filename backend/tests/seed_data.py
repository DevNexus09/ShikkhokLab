"""The seed fixtures parsed into schema models, for domain tests that need no database."""

import json
from functools import cache
from pathlib import Path
from typing import Any

from pydantic import TypeAdapter

from app.schemas.bank import Misconception, Persona
from app.schemas.check import DiagnosticQuestion, DiagnosticTest
from app.schemas.dashboards import ClassTrendPoint, MoveStat, PrincipalStats
from app.schemas.practise import PracticeSession, ReadinessProgress
from app.schemas.prove import ReCheck
from app.schemas.sathi import SathiScript
from app.schemas.school import ClassSection, Teacher

SEED_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "seed"


def raw(name: str) -> Any:
    return json.loads((SEED_DIR / f"{name}.json").read_text(encoding="utf-8"))


def parse[T](kind: type[T] | Any, data: Any) -> T:
    result: T = TypeAdapter(kind).validate_python(data)
    return result


@cache
def tests() -> list[DiagnosticTest]:
    return parse(list[DiagnosticTest], raw("diagnostics"))


@cache
def sections() -> dict[str, ClassSection]:
    rows: list[ClassSection] = parse(list[ClassSection], raw("sections"))
    return {s.id: s for s in rows}


@cache
def bank() -> dict[str, Misconception]:
    rows: list[Misconception] = parse(list[Misconception], raw("bank"))
    return {m.id: m for m in rows}


@cache
def sessions() -> list[PracticeSession]:
    return parse(list[PracticeSession], raw("sessions"))


@cache
def rechecks() -> list[ReCheck]:
    return parse(list[ReCheck], raw("rechecks"))


@cache
def teachers() -> list[Teacher]:
    return parse(list[Teacher], raw("teachers"))


def personas() -> list[Persona]:
    return parse(list[Persona], raw("personas"))


def recheck_template(topic: str) -> list[DiagnosticQuestion]:
    return parse(list[DiagnosticQuestion], raw("recheckQuestions").get(topic, []))


def snapshots() -> dict[str, Any]:
    s = raw("snapshots")
    return {
        "principalStats": parse(PrincipalStats, s["principalStats"]),
        "classTrend": parse(list[ClassTrendPoint], s["classTrend"]),
        "teachingMoves": parse(list[MoveStat], s["teachingMoves"]),
        "newTeacherReadiness": parse(ReadinessProgress, s["newTeacherReadiness"]),
    }


def sathi_scripts() -> list[SathiScript]:
    return parse(list[SathiScript], raw("content")["sathiScripts"])
