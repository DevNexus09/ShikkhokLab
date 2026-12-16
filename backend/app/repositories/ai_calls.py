"""What each call to Claude or Google cost, for whom."""

from app.ai.claude import AIUsage
from app.ai.sheets import OnUsage
from app.db import models as m
from app.db.session import Database


def recorder(database: Database, school_id: str, user_id: str) -> OnUsage:
    async def record(usage: AIUsage) -> None:
        async with database.sessions() as db:
            db.add(
                m.AiCall(
                    school_id=school_id,
                    user_id=user_id,
                    feature=usage.feature,
                    model=usage.model,
                    input_tokens=usage.input_tokens,
                    output_tokens=usage.output_tokens,
                    cache_read_tokens=usage.cache_read_tokens,
                    cost_usd=usage.cost_usd,
                    latency_ms=usage.latency_ms,
                    stop_reason=usage.stop_reason,
                )
            )
            await db.commit()

    return record


async def record_speech(
    database: Database, school_id: str, user_id: str, feature: str, cost_usd: float
) -> None:
    async with database.sessions() as db:
        db.add(
            m.AiCall(
                school_id=school_id,
                user_id=user_id,
                feature=feature,
                model="google",
                input_tokens=0,
                output_tokens=0,
                cache_read_tokens=0,
                cost_usd=cost_usd,
                latency_ms=0,
            )
        )
        await db.commit()
