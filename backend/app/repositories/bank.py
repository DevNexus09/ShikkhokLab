from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import models as m
from app.schemas.bank import Misconception, Persona


async def misconceptions(db: AsyncSession, school_id: str | None) -> dict[str, Misconception]:
    """The shared bank plus this school's own entries, in bank order, keyed by id."""
    rows = (
        await db.execute(
            select(m.Misconception)
            .where(or_(m.Misconception.school_id.is_(None), m.Misconception.school_id == school_id))
            .order_by(m.Misconception.position, m.Misconception.id)
        )
    ).scalars()
    return {
        r.id: Misconception.model_validate(
            {
                "id": r.id,
                "title": r.title,
                "topic": r.topic,
                "description": r.description,
                "detectionRule": r.detection_rule,
                "exampleItem": r.example_item,
                "exampleWrongAnswer": r.example_wrong_answer,
                "exampleCorrectAnswer": r.example_correct_answer,
                "aiBehaviour": r.ai_behaviour,
                "clearingMoves": r.clearing_moves,
                "nctb": r.nctb,
                "prevalence": r.prevalence,
            }
        )
        for r in rows
    }


async def personas(db: AsyncSession) -> list[Persona]:
    rows = (await db.execute(select(m.Persona).order_by(m.Persona.position))).scalars()
    return [Persona.model_validate({"id": r.id, **r.data}) for r in rows]
