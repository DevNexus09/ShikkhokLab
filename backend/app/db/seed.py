"""Loads the demo school from fixtures/seed/ (exported from the frontend mock by `npm run golden`).

Run: uv run python -m app.db.seed [--reset]
--reset empties every table first and is refused outside local and CI.
"""

import argparse
import asyncio
import json
from datetime import date, datetime
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.db import models as m
from app.db import views
from app.db.base import Base
from app.db.session import Database

SEED_DIR = Path(__file__).resolve().parents[2] / "fixtures" / "seed"
DEMO_SCHOOL_ID = "school-demo"

Row = dict[str, Any]


def load(seed_dir: Path, name: str) -> Any:
    return json.loads((seed_dir / f"{name}.json").read_text(encoding="utf-8"))


def day(value: str) -> date:
    return date.fromisoformat(value)


def people(seed_dir: Path, school_id: str) -> list[Base]:
    info = load(seed_dir, "school")
    users: list[Base] = [
        m.School(
            id=school_id,
            name=info["name"],
            settings={
                "isDemo": True,
                "newTeacherTargetSessions": info["newTeacherTargetSessions"],
            },
        )
    ]
    rows: list[Base] = []
    for i, t in enumerate(load(seed_dir, "teachers")):
        users.append(
            m.User(
                id=t["id"],
                name=t["name"],
                name_bn=t["nameBn"],
                subject=t["subject"],
                years_teaching=t["yearsTeaching"],
                designation=t.get("designation"),
            )
        )
        rows.append(
            m.Membership(
                user_id=t["id"],
                school_id=school_id,
                role=t["role"],
                is_admin=t["role"] == "principal",
                mentor_id=t.get("mentorId"),
                section_ids=t["sectionIds"],
                position=i,
            )
        )
    rows.append(m.Consent(school_id=school_id, kind="student-data", signed_by="Md. Kamrul Hasan"))
    for s in load(seed_dir, "sections"):
        rows.append(
            m.Section(
                id=s["id"],
                school_id=school_id,
                class_level=s["classLevel"],
                section=s["section"],
                name=s["name"],
                teacher_id=s["teacherId"],
            )
        )
        rows += [
            m.Student(
                id=st["id"],
                school_id=school_id,
                section_id=s["id"],
                roll=st["roll"],
                name=st["name"],
            )
            for st in s["students"]
        ]
    return users + rows


def bank(seed_dir: Path) -> list[Base]:
    rows: list[Base] = [
        m.Misconception(
            id=b["id"],
            school_id=None,
            position=i,
            topic=b["topic"],
            title=b["title"],
            description=b["description"],
            detection_rule=b["detectionRule"],
            example_item=b["exampleItem"],
            example_wrong_answer=b["exampleWrongAnswer"],
            example_correct_answer=b["exampleCorrectAnswer"],
            ai_behaviour=b["aiBehaviour"],
            clearing_moves=b["clearingMoves"],
            nctb=b["nctb"],
            prevalence=b["prevalence"],
        )
        for i, b in enumerate(load(seed_dir, "bank"))
    ]
    rows += [
        m.Persona(id=p["id"], position=i, data={k: v for k, v in p.items() if k != "id"})
        for i, p in enumerate(load(seed_dir, "personas"))
    ]
    return rows


def diagnostic(d: Row, school_id: str) -> list[Base]:
    dg = d["id"]
    rows: list[Base] = [
        m.Diagnostic(
            id=dg,
            school_id=school_id,
            section_id=d["sectionId"],
            topic=d["topic"],
            title=d["title"],
            date=day(d["date"]),
            status=d["status"],
            sheets_uploaded=d["sheetsUploaded"],
            recheck_id=d.get("recheckId"),
        )
    ]
    rows += [
        m.Question(
            diagnostic_id=dg,
            number=q["number"],
            prompt=q["prompt"],
            prompt_bn=q["promptBn"],
            correct_answer=q["correctAnswer"],
            predicted=q["predicted"],
        )
        for q in d["questions"]
    ]
    rows += [
        m.StudentAnswer(
            diagnostic_id=dg,
            student_id=a["studentId"],
            question_number=a["questionNumber"],
            answer=a["answer"],
            correct=a["correct"],
            confidence=a["confidence"],
        )
        for a in d["answers"]
    ]
    rows += [
        m.MisconceptionMatch(
            diagnostic_id=dg,
            student_id=x["studentId"],
            misconception_id=x["misconceptionId"],
            position=i,
            strength=x["strength"],
            evidence=x["evidence"],
        )
        for i, x in enumerate(d["matches"])
    ]
    rows += [
        m.LowConfidenceRead(
            diagnostic_id=dg,
            student_id=x["studentId"],
            question_number=x["questionNumber"],
            position=i,
            read_as=x["readAs"],
            alternatives=x["alternatives"],
            reason=x["reason"],
        )
        for i, x in enumerate(d["lowConfidence"])
    ]
    rows += [
        m.UnmatchedCluster(
            id=c["id"],
            diagnostic_id=dg,
            position=i,
            question_number=c["questionNumber"],
            answer=c["answer"],
            student_ids=c["studentIds"],
            note=c["note"],
            suggested_name=c.get("suggestedName"),
        )
        for i, c in enumerate(d["unmatchedClusters"])
    ]
    return rows


def session(s: Row, school_id: str, notes: dict[str, str]) -> list[Base]:
    sid = s["id"]
    rows: list[Base] = [
        m.PracticeSession(
            id=sid,
            school_id=school_id,
            teacher_id=s["teacherId"],
            based_on_test_id=s["basedOnTestId"],
            title=s["title"],
            topic=s["topic"],
            misconception_ids=s["misconceptionIds"],
            persona_ids=s["personaIds"],
            date=day(s["date"]),
            duration_sec=s["durationSec"],
            mode=s["mode"],
            coach_score=s["coachScore"],
            mentor_status=s["mentorStatus"],
            mentor_score=s.get("mentorScore"),
            share_note=notes.get(s["mentorStatus"]),
        )
    ]
    rows += [
        m.TranscriptTurn(
            session_id=sid,
            position=i,
            id=t["id"],
            t=t["t"],
            speaker=t["speaker"],
            bn=t["bn"],
            en=t["en"],
            misconception_id=t.get("misconceptionId"),
        )
        for i, t in enumerate(s["transcript"])
    ]
    rows += [
        m.KnowledgeEvent(
            session_id=sid,
            position=i,
            t=e["t"],
            persona_id=e["personaId"],
            misconception_id=e["misconceptionId"],
            change=e["change"],
            cause=e["cause"],
        )
        for i, e in enumerate(s["knowledgeEvents"])
    ]
    rows += [
        m.KeyMoment(
            id=k["id"],
            session_id=sid,
            position=i,
            t=k["t"],
            type=k["type"],
            title=k["title"],
            description=k["description"],
            turn_id=k["turnId"],
        )
        for i, k in enumerate(s["keyMoments"])
    ]
    rows += [
        m.MentorComment(
            id=c["id"],
            session_id=sid,
            position=i,
            key_moment_id=c.get("keyMomentId"),
            t=c.get("t"),
            mentor_id=c["mentorId"],
            text=c["text"],
            created_at=datetime.fromisoformat(c["createdAt"]),
        )
        for i, c in enumerate(s["mentorComments"])
    ]
    return rows


def school_work(seed_dir: Path, school_id: str) -> list[Base]:
    rows: list[Base] = []
    for d in load(seed_dir, "diagnostics"):
        rows += diagnostic(d, school_id)
    notes = load(seed_dir, "shareNotes")
    for s in load(seed_dir, "sessions"):
        rows += session(s, school_id, notes)
    rows += [
        m.ReCheck(
            id=r["id"],
            school_id=school_id,
            test_id=r["testId"],
            date=day(r["date"]),
            status=r["status"],
            questions=r["questions"],
            students_checked=r["studentsChecked"],
            average_score_before=r["averageScoreBefore"],
            average_score_after=r["averageScoreAfter"],
            results=r["results"],
        )
        for r in load(seed_dir, "rechecks")
    ]
    bangla = load(seed_dir, "reteachBangla")
    rows += [
        m.ReteachPack(
            id=p["id"],
            school_id=school_id,
            test_id=p["testId"],
            title=p["title"],
            pack_date=day(p["createdAt"]),
            groups=p["groups"],
            lesson_plan=p["lessonPlan"],
            worksheets=p["worksheets"],
            bn_text=bangla.get(p["testId"]),
        )
        for p in load(seed_dir, "reteachPacks")
    ]
    return rows


def content(seed_dir: Path, school_id: str) -> list[Base]:
    rows: list[Base] = [
        m.SheetTemplate(topic=topic, kind="recheck", questions=questions)
        for topic, questions in load(seed_dir, "recheckQuestions").items()
    ]
    # The printed check for a topic is the one its first test used.
    first = {d["topic"]: d["questions"] for d in reversed(load(seed_dir, "diagnostics"))}
    rows += [
        m.SheetTemplate(topic=topic, kind="check", questions=questions)
        for topic, questions in first.items()
    ]
    rows += [
        m.Notification(
            id=n["id"],
            school_id=school_id,
            position=i,
            title=n["title"],
            time_label=n["time"],
            unread=n["unread"],
        )
        for i, n in enumerate(load(seed_dir, "notifications"))
    ]
    rows += [
        m.SchoolSnapshot(school_id=school_id, key=key, data=data)
        for key, data in load(seed_dir, "snapshots").items()
    ]
    rows += [m.AppContent(key=key, data=data) for key, data in load(seed_dir, "content").items()]
    return rows


async def seed(
    db: AsyncSession, seed_dir: Path = SEED_DIR, school_id: str = DEMO_SCHOOL_ID
) -> None:
    """Adds the demo school. The caller commits. Fails if the school already exists."""
    rows = [
        *people(seed_dir, school_id),
        *bank(seed_dir),
        *school_work(seed_dir, school_id),
        *content(seed_dir, school_id),
    ]
    # Insert table by table in foreign-key order: every reference points at a row already written.
    for table in Base.metadata.sorted_tables:
        batch = [row for row in rows if row.__table__ is table]
        if batch:
            db.add_all(batch)
            await db.flush()
    await views.refresh(db)


async def reset(db: AsyncSession) -> None:
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    await db.execute(text(f"truncate {tables} cascade"))  # nosemgrep


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reset", action="store_true", help="empty every table first")
    args = parser.parse_args()
    settings = get_settings()
    if args.reset and settings.env not in ("local", "ci"):
        raise SystemExit("--reset is only allowed when ENV is local or ci")
    database = Database(settings.database_url)
    async with database.sessions() as db:
        if args.reset:
            await reset(db)
        await seed(db)
        await db.commit()
    await database.dispose()
    print(f"Seeded {DEMO_SCHOOL_ID} from {SEED_DIR}")  # CLI output


if __name__ == "__main__":
    asyncio.run(main())
