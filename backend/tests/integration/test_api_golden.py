"""Every read endpoint returns exactly what the frontend mock returns (backend/fixtures/golden)."""

from pathlib import Path

import pytest

from tests.golden import function_and_arg, golden_files, load_golden
from tests.integration.conftest import SignInAs

# Mock function -> (method, path). {arg} is the part after the dot in the golden file name.
ENDPOINTS: dict[str, tuple[str, str]] = {
    "getCurrentTeacher": ("GET", "/me"),
    "getMentor": ("GET", "/me/mentor"),
    "getTeachers": ("GET", "/teachers"),
    "getNotifications": ("GET", "/notifications"),
    "getClasses": ("GET", "/sections"),
    "getClass": ("GET", "/sections/{arg}"),
    "getPersonas": ("GET", "/personas"),
    "getBank": ("GET", "/bank"),
    "getBankEntry": ("GET", "/bank/{arg}"),
    "getBankSightings": ("GET", "/bank/{arg}/sightings"),
    "getTests": ("GET", "/tests"),
    "getTest": ("GET", "/tests/{arg}"),
    "getCheckResults": ("GET", "/tests/{arg}/results"),
    "getSheetQuestions": ("GET", "/sheets/{arg}/questions"),
    "getReadiness": ("GET", "/practise/readiness"),
    "getSessions": ("GET", "/practise/sessions"),
    "getPracticeProgress": ("GET", "/practise/progress"),
    "getSimScript": ("GET", "/practise/sim-script"),
    "getSession": ("GET", "/practise/sessions/{arg}"),
    "getMentorInbox": ("GET", "/mentor/inbox"),
    "getMentorAgreement": ("GET", "/mentor/agreement"),
    "getReteachPack": ("GET", "/reteach/{arg}"),
    "rewriteReteachInBangla": ("POST", "/reteach/{arg}/rewrite-bn"),
    "getReChecks": ("GET", "/rechecks"),
    "getReCheck": ("GET", "/rechecks/{arg}"),
    "getReCheckDraft": ("GET", "/rechecks/{arg}/draft"),
    "getProveResults": ("GET", "/prove/{arg}"),
    "getPrincipalStats": ("GET", "/principal/stats"),
    "getPrincipalSummary": ("GET", "/principal/summary"),
    "getTeacherDashboard": ("GET", "/dashboard/teacher"),
    "getHelpSnippets": ("GET", "/help/snippets"),
    "getSathiSuggestions": ("GET", "/sathi/suggestions"),
}

# Who reads each one; everything else is the teacher's. getSathiSuggestions takes the role as arg.
ROLES = {
    "getTeachers": "mentor",
    "getMentorInbox": "mentor",
    "getMentorAgreement": "mentor",
    "getReadiness": "newTeacher",
    "getPrincipalStats": "principal",
    "getPrincipalSummary": "principal",
}


def test_every_golden_function_has_an_endpoint() -> None:
    assert {function_and_arg(p)[0] for p in golden_files()} <= ENDPOINTS.keys()


@pytest.mark.parametrize("path", golden_files(), ids=lambda p: p.stem)
async def test_endpoint_matches_golden(sign_in_as: SignInAs, path: Path) -> None:
    name, arg = function_and_arg(path)
    method, url = ENDPOINTS[name]
    role = arg if name == "getSathiSuggestions" and arg else ROLES.get(name, "teacher")
    api = await sign_in_as(role)

    res = await api.request(method, "/api/v1" + url.format(arg=arg))

    assert res.status_code == 200, res.text
    assert res.json()["data"] == load_golden(path)
