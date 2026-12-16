"""Golden fixtures (exported from the frontend mock) and the schema each one must match."""

import json
from pathlib import Path
from typing import Any

from app.schemas import bank, check, dashboards, practise, prove, sathi, school

GOLDEN_DIR = Path(__file__).resolve().parents[1] / "fixtures" / "golden"

# Mock function name -> the response type it returns.
SCHEMAS: dict[str, Any] = {
    "getCurrentTeacher": school.Teacher,
    "getTeachers": list[school.Teacher],
    "getMentor": school.Teacher,
    "getNotifications": list[school.AppNotification],
    "getClasses": list[school.ClassSection],
    "getClass": school.ClassSection,
    "getPersonas": list[bank.Persona],
    "getBank": list[bank.Misconception],
    "getBankEntry": bank.Misconception,
    "getBankSightings": list[bank.BankSighting],
    "getTests": list[check.TestSummary],
    "getTest": check.DiagnosticTest,
    "getCheckResults": check.CheckResults,
    "getSheetQuestions": list[check.DiagnosticQuestion],
    "getReadiness": practise.ReadinessProgress,
    "getSessions": list[practise.SessionSummary],
    "getPracticeProgress": practise.PracticeProgress,
    "getSimScript": practise.SimScript,
    "getSession": practise.PracticeSession,
    "getMentorInbox": list[practise.MentorInboxItem],
    "getMentorAgreement": practise.MentorAgreement,
    "getReteachPack": prove.ReteachPack,
    "rewriteReteachInBangla": prove.ReteachText,
    "getReChecks": list[prove.ReCheckRow],
    "getReCheck": prove.ReCheck,
    "getReCheckDraft": prove.ReCheckDraft,
    "getProveResults": prove.ProveResults,
    "getPrincipalStats": dashboards.PrincipalStats,
    "getPrincipalSummary": dashboards.PrincipalSummary,
    "getTeacherDashboard": dashboards.TeacherDashboard,
    "getHelpSnippets": list[sathi.HelpSnippet],
    "getSathiSuggestions": list[str],
}


def golden_files() -> list[Path]:
    return sorted(GOLDEN_DIR.glob("*.json"))


def function_and_arg(path: Path) -> tuple[str, str | None]:
    """'getCheckResults.t-7a-fractions.json' -> ('getCheckResults', 't-7a-fractions')."""
    name, _, arg = path.stem.partition(".")
    return name, arg or None


def load_golden(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))
