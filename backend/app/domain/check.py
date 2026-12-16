"""Diagnostic summaries: ports of summarizeTest, getCheckResults, getBankSightings (mockApi.ts)."""

from collections import Counter

from app.domain.numbers import js_round
from app.schemas.bank import BankSighting, Misconception
from app.schemas.check import CheckResults, DiagnosticTest, MisconceptionSummary, TestSummary
from app.schemas.school import ClassSection


def average_score(test: DiagnosticTest) -> int:
    """% of all answers on the test that are correct."""
    if not test.answers:  # printed but not read yet
        return 0
    return js_round(sum(a.correct for a in test.answers) / len(test.answers) * 100)


def summarize_test(
    test: DiagnosticTest, section: ClassSection | None, bank: dict[str, Misconception]
) -> TestSummary:
    counts = Counter(m.misconception_id for m in test.matches)
    top = counts.most_common(1)[0] if counts else None  # ties: first seen wins, as in the mock
    return TestSummary(
        id=test.id,
        title=test.title,
        topic=test.topic,
        section_id=test.section_id,
        section_name=section.name if section else test.section_id,
        date=test.date,
        status=test.status,
        sheets_uploaded=test.sheets_uploaded,
        student_count=len(section.students) if section else 0,
        average_score=average_score(test),
        top_misconception_id=top[0] if top else None,
        top_misconception_title=bank[top[0]].title.en if top and top[0] in bank else None,
        top_misconception_count=top[1] if top else 0,
        has_recheck=bool(test.recheck_id),
    )


def check_results(
    test: DiagnosticTest, section: ClassSection, bank: dict[str, Misconception]
) -> CheckResults:
    """Which misconceptions the class holds (most common first) and who holds each."""
    holders: dict[str, set[str]] = {}
    for match in test.matches:
        holders.setdefault(match.misconception_id, set()).add(match.student_id)
    summary = [
        MisconceptionSummary(
            misconception=bank[misconception_id],
            count=sum(m.misconception_id == misconception_id for m in test.matches),
            students=[s for s in section.students if s.id in ids],
        )
        for misconception_id, ids in holders.items()
    ]
    with_any = {m.student_id for m in test.matches}
    checked = {a.student_id for a in test.answers}  # absent students are not "secure"
    return CheckResults(
        test=test,
        section=section,
        average_score=average_score(test),
        summary=sorted(summary, key=lambda s: s.count, reverse=True),
        secure_students=[s for s in section.students if s.id in checked - with_any],
    )


def bank_sightings(
    misconception_id: str,
    tests: list[DiagnosticTest],
    sections: dict[str, ClassSection],
    teacher_id: str,
    bank: dict[str, Misconception],
) -> list[BankSighting]:
    """The teacher's own diagnostics where this misconception turned up, newest first."""
    rows = []
    for test in tests:
        section = sections.get(test.section_id)
        if section is None or section.teacher_id != teacher_id:
            continue
        summary = summarize_test(test, section, bank)
        count = len({m.student_id for m in test.matches if m.misconception_id == misconception_id})
        if count > 0:
            rows.append(
                BankSighting(
                    test_id=test.id,
                    title=test.title,
                    section_name=summary.section_name,
                    date=test.date,
                    count=count,
                    student_count=summary.student_count,
                )
            )
    return sorted(rows, key=lambda r: r.date, reverse=True)
