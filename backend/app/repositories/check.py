from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.check import DiagnosticTest


async def diagnostics(
    db: AsyncSession, school_id: str, test_id: str | None = None
) -> list[DiagnosticTest]:
    """Full diagnostics (oldest first), or just one when test_id is given.
    shortcut: loads every answer; fine for a school's few tests, add a summary query at scale."""
    query = select(m.Diagnostic).where(m.Diagnostic.school_id == school_id)
    if test_id is not None:
        query = query.where(m.Diagnostic.id == test_id)
    else:  # a re-check's own sheets are not a test of their own
        query = query.where(m.Diagnostic.kind == "check")
    tests = list((await db.execute(query.order_by(m.Diagnostic.date, m.Diagnostic.id))).scalars())
    ids = [t.id for t in tests]
    if not ids:
        return []
    rechecked = await db.execute(
        select(m.ReCheck.sheets_id, m.ReCheck.test_id).where(m.ReCheck.sheets_id.in_(ids))
    )
    recheck_of = {sheets: test for sheets, test in rechecked.all()}
    parts: dict[str, dict[str, list[dict[str, Any]]]] = defaultdict(lambda: defaultdict(list))

    for q in (
        await db.execute(
            select(m.Question).where(m.Question.diagnostic_id.in_(ids)).order_by(m.Question.number)
        )
    ).scalars():
        parts[q.diagnostic_id]["questions"].append(
            {
                "number": q.number,
                "prompt": q.prompt,
                "promptBn": q.prompt_bn,
                "correctAnswer": q.correct_answer,
                "predicted": q.predicted,
            }
        )
    answers = await db.execute(
        select(m.StudentAnswer)
        .join(m.Student, m.Student.id == m.StudentAnswer.student_id)
        .where(m.StudentAnswer.diagnostic_id.in_(ids))
        .order_by(m.Student.roll, m.StudentAnswer.question_number)
    )
    for a in answers.scalars():
        parts[a.diagnostic_id]["answers"].append(
            {
                "studentId": a.student_id,
                "questionNumber": a.question_number,
                "answer": a.answer,
                "correct": a.correct,
                "confidence": a.confidence,
            }
        )
    for x in (
        await db.execute(
            select(m.MisconceptionMatch)
            .where(m.MisconceptionMatch.diagnostic_id.in_(ids))
            .order_by(m.MisconceptionMatch.position)
        )
    ).scalars():
        parts[x.diagnostic_id]["matches"].append(
            {
                "studentId": x.student_id,
                "misconceptionId": x.misconception_id,
                "strength": x.strength,
                "evidence": x.evidence,
            }
        )
    for r in (
        await db.execute(
            select(m.LowConfidenceRead)
            .where(
                m.LowConfidenceRead.diagnostic_id.in_(ids), m.LowConfidenceRead.resolved.is_(False)
            )
            .order_by(m.LowConfidenceRead.position, m.LowConfidenceRead.question_number)
        )
    ).scalars():
        parts[r.diagnostic_id]["lowConfidence"].append(
            {
                "studentId": r.student_id,
                "questionNumber": r.question_number,
                "readAs": r.read_as,
                "alternatives": r.alternatives,
                "reason": r.reason,
                "hasPhoto": True if r.crop_key else None,
            }
        )
    for c in (
        await db.execute(
            select(m.UnmatchedCluster)
            .where(m.UnmatchedCluster.diagnostic_id.in_(ids))
            .order_by(m.UnmatchedCluster.position)
        )
    ).scalars():
        parts[c.diagnostic_id]["unmatchedClusters"].append(
            {
                "id": c.id,
                "questionNumber": c.question_number,
                "answer": c.answer,
                "studentIds": c.student_ids,
                "note": c.note,
                "suggestedName": c.suggested_name,
                "bankEntryId": c.bank_entry_id,
            }
        )
    return [
        DiagnosticTest.model_validate(
            {
                "id": t.id,
                "title": t.title,
                "topic": t.topic,
                "sectionId": t.section_id,
                "date": t.date.isoformat(),
                "status": t.status,
                "sheetsUploaded": t.sheets_uploaded,
                "questions": parts[t.id]["questions"],
                "answers": parts[t.id]["answers"],
                "matches": parts[t.id]["matches"],
                "lowConfidence": parts[t.id]["lowConfidence"],
                "unmatchedClusters": parts[t.id]["unmatchedClusters"],
                "recheckId": t.recheck_id,
                "recheckOf": recheck_of.get(t.id),
            }
        )
        for t in tests
    ]
