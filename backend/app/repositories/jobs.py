"""The job queue's own tables (made by procrastinate): how it is doing, and what failed."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from sqlalchemy import RowMapping, text
from sqlalchemy.ext.asyncio import AsyncSession

_WAITING = text("""
    select j.task_name as task, count(*) as waiting,
        max(extract(epoch from now() - coalesce(j.scheduled_at, d.at)))::float as oldest_seconds
    from procrastinate.procrastinate_jobs j
    join procrastinate.procrastinate_events d on d.job_id = j.id and d.type = 'deferred'
    where j.status = 'todo' and coalesce(j.scheduled_at, d.at) <= now()
    group by j.task_name order by j.task_name
""")
_TAKEN = text("""
    select j.task_name as task,
        percentile_cont(0.95) within group (order by extract(epoch from s.at - d.at)) as p95_seconds
    from procrastinate.procrastinate_jobs j
    join procrastinate.procrastinate_events s on s.job_id = j.id and s.type = 'succeeded'
    join procrastinate.procrastinate_events d on d.job_id = j.id and d.type = 'deferred'
    where s.at > now() - interval '1 hour'
    group by j.task_name order by j.task_name
""")
_HEARTBEAT = text("""
    select extract(epoch from now() - max(last_heartbeat))::float
    from procrastinate.procrastinate_workers
""")
_FAILED = text("""
    select j.id, j.task_name as task, j.args, j.attempts,
        max(e.at) filter (where e.type = 'failed') as failed_at
    from procrastinate.procrastinate_jobs j
    join procrastinate.procrastinate_events e on e.job_id = j.id
    where j.status = 'failed'
    group by j.id order by failed_at desc limit 100
""")
_ONE_FAILED = text("""
    select task_name as task, args from procrastinate.procrastinate_jobs
    where id = :id and status = 'failed'
""")
# A job like it (same queueing lock) is in the queue, where there can be only one.
_IS_WAITING = text("""
    select exists (
        select 1 from procrastinate.procrastinate_jobs f
        join procrastinate.procrastinate_jobs w using (queueing_lock)
        where f.id = :id and w.status = 'todo')
""")


@dataclass(frozen=True)
class Health:
    waiting: Sequence[RowMapping]  # task, waiting, oldest_seconds
    taken: Sequence[RowMapping]  # task, p95_seconds: from asked to done, over the last hour
    heartbeat_seconds: float | None  # since any worker was last seen


async def health(db: AsyncSession) -> Health:
    return Health(
        waiting=(await db.execute(_WAITING)).mappings().all(),
        taken=(await db.execute(_TAKEN)).mappings().all(),
        heartbeat_seconds=await db.scalar(_HEARTBEAT),
    )


async def failed(db: AsyncSession) -> Sequence[RowMapping]:
    return (await db.execute(_FAILED)).mappings().all()


async def failed_job(db: AsyncSession, job_id: int) -> tuple[str, dict[str, Any]] | None:
    row = (await db.execute(_ONE_FAILED, {"id": job_id})).first()
    return (row.task, row.args) if row else None


async def is_waiting(db: AsyncSession, job_id: int) -> bool:
    return bool(await db.scalar(_IS_WAITING, {"id": job_id}))
