"""Domain functions run on the seed data must give exactly what the frontend mock gave."""

from typing import Any

import pytest
from pydantic import TypeAdapter

from app.domain import check, dashboards, practise, prove
from app.domain.matching import match_misconceptions, predicted_misconceptions
from tests import seed_data as seed
from tests.golden import GOLDEN_DIR, load_golden

TEST_IDS = [t.id for t in seed.tests()]


def golden(name: str) -> Any:
    return load_golden(GOLDEN_DIR / f"{name}.json")


def dump(value: Any) -> Any:
    return TypeAdapter(type(value) if not isinstance(value, list) else list[Any]).dump_python(
        value, mode="json", by_alias=True
    )


def diagnostic(test_id: str) -> Any:
    return next(t for t in seed.tests() if t.id == test_id)


@pytest.mark.parametrize("test_id", TEST_IDS)
def test_matches_are_rederived_from_answers_alone(test_id: str) -> None:
    test = diagnostic(test_id)
    section = seed.sections()[test.section_id]

    matches = match_misconceptions(
        test.questions,
        test.answers,
        [s.id for s in section.students],
        predicted_misconceptions(test.questions),
    )

    # Same matches with the same evidence. Order within a student is not meaningful: the API
    # returns stored matches in their stored order.
    def by_key(ms: list[Any]) -> dict[tuple[str, str], Any]:
        return {(m.student_id, m.misconception_id): m for m in ms}

    assert by_key(matches) == by_key(test.matches)
    assert len(matches) == len(test.matches)


def test_headline_story_number_holds() -> None:
    results = check.check_results(diagnostic("t-7a-fractions"), seed.sections()["7A"], seed.bank())

    assert (results.summary[0].misconception.id, results.summary[0].count) == ("FR-01", 14)
    assert len(results.section.students) == 40


def test_test_list() -> None:
    summaries = [
        check.summarize_test(t, seed.sections().get(t.section_id), seed.bank())
        for t in seed.tests()
    ]
    newest_first = sorted(summaries, key=lambda s: s.date, reverse=True)

    assert dump(newest_first) == golden("getTests")


@pytest.mark.parametrize("test_id", TEST_IDS)
def test_check_results(test_id: str) -> None:
    test = diagnostic(test_id)

    results = check.check_results(test, seed.sections()[test.section_id], seed.bank())

    assert dump(results) == golden(f"getCheckResults.{test_id}")


@pytest.mark.parametrize("misconception_id", list(seed.bank()))
def test_bank_sightings(misconception_id: str) -> None:
    rows = check.bank_sightings(
        misconception_id, seed.tests(), seed.sections(), "tch-ashish", seed.bank()
    )

    assert dump(rows) == golden(f"getBankSightings.{misconception_id}")


def test_session_list_and_progress() -> None:
    summaries = sorted(
        (practise.summarize_session(s) for s in seed.sessions()),
        key=lambda s: s.date,
        reverse=True,
    )

    assert dump(summaries) == golden("getSessions")
    assert dump(practise.practice_progress(seed.sessions())) == golden("getPracticeProgress")


def test_mentor_inbox() -> None:
    notes = seed.raw("shareNotes")
    by_session = {s.id: notes[s.mentor_status] for s in seed.sessions() if s.mentor_status in notes}

    inbox = practise.mentor_inbox(seed.sessions(), seed.teachers(), by_session)

    assert dump(inbox) == golden("getMentorInbox")


@pytest.mark.parametrize("test_id", TEST_IDS)
def test_recheck_draft(test_id: str) -> None:
    test = diagnostic(test_id)

    draft = prove.recheck_draft(
        test, seed.sections()[test.section_id], seed.bank(), seed.recheck_template(test.topic)
    )

    assert dump(draft) == golden(f"getReCheckDraft.{test_id}")


def test_prove_results_for_the_finished_recheck() -> None:
    recheck = next(r for r in seed.rechecks() if r.status == "results-in")
    test = diagnostic(recheck.test_id)
    summary = check.summarize_test(test, seed.sections()[test.section_id], seed.bank())
    students = {s.id: s for sec in seed.sections().values() for s in sec.students}

    results = prove.prove_results(recheck, summary, seed.bank(), students)

    assert dump(results) == golden(f"getProveResults.{recheck.test_id}")
    fr01 = next(r for r in recheck.results if r.misconception_id == "FR-01")
    assert (fr01.before, fr01.after) == (14, 4)


def test_teacher_dashboard() -> None:
    snaps = seed.snapshots()
    mitu = next(p for p in seed.personas() if p.id == "mitu")

    board = dashboards.teacher_dashboard(
        seed.sessions(),
        seed.rechecks(),
        snaps["classTrend"],
        snaps["teachingMoves"],
        mitu.name.en,
    )

    assert dump(board) == golden("getTeacherDashboard")
    assert [r.session for r in board.rubric_by_session] == ["S1", "S2", "S3", "S4"]


def test_principal_summary() -> None:
    snaps = seed.snapshots()
    school = seed.raw("school")

    summary = dashboards.principal_summary(
        snaps["principalStats"],
        school["newTeacherTargetSessions"],
        snaps["newTeacherReadiness"].practice_minutes_goal,
    )

    assert dump(summary) == golden("getPrincipalSummary")
