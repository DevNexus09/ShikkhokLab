"""The promises about background work (docs/RUNBOOK.md). An uptime monitor asks GET /health/jobs and
pages whoever is on call: the worker cannot report that it is down itself."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.jobs.queue import PROCESS_SHEETS, SCORE_SESSION
from app.repositories import jobs

MAX_WAIT_SECONDS = 120
MAX_SILENCE_SECONDS = 120
P95_SECONDS = {PROCESS_SHEETS: 180, SCORE_SESSION: 60}


async def missed(db: AsyncSession) -> list[str]:
    now = await jobs.health(db)
    problems = [
        f"{w['task']} has waited {w['oldest_seconds']:.0f} s"
        for w in now.waiting
        if w["oldest_seconds"] > MAX_WAIT_SECONDS
    ]
    problems += [
        f"{t['task']} takes {t['p95_seconds']:.0f} s"
        for t in now.taken
        if t["p95_seconds"] > P95_SECONDS.get(t["task"], float("inf"))
    ]
    if now.heartbeat_seconds is None or now.heartbeat_seconds > MAX_SILENCE_SECONDS:
        problems.append("no worker is running")
    return problems
