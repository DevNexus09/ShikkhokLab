from fastapi import APIRouter

from app.api.reading import AppDeps, Queue
from app.deps import Db, User
from app.schemas.envelope import Envelope, Ok
from app.schemas.prove import GroupMove, PackEdit, PackStatus, ReteachPack, ReteachText
from app.services import reteach

router = APIRouter(tags=["reteach"])


@router.get("/reteach/{test_id}")
async def pack(test_id: str, db: Db, user: User) -> Envelope[ReteachPack]:
    return Envelope(data=await reteach.pack(db, user, test_id))


@router.patch("/reteach/{test_id}")
async def edit(test_id: str, body: PackEdit, db: Db, user: User) -> Envelope[ReteachPack]:
    return Envelope(data=await reteach.edit(db, user, test_id, body))


@router.get("/reteach/{test_id}/status")
async def status(test_id: str, db: Db, user: User) -> Envelope[PackStatus]:
    return Envelope(data=await reteach.status(db, user, test_id))


@router.post("/reteach/{test_id}:generate")
async def generate(test_id: str, db: Db, user: User, queue: Queue) -> Envelope[Ok]:
    await reteach.generate(db, user, queue, test_id)
    return Envelope(data=Ok())


@router.patch("/reteach/{test_id}/groups")
async def move(test_id: str, body: GroupMove, db: Db, user: User) -> Envelope[ReteachPack]:
    return Envelope(data=await reteach.move(db, user, test_id, body))


@router.post("/reteach/{test_id}/rewrite-bn")
async def rewrite_bangla(test_id: str, db: Db, user: User, deps: AppDeps) -> Envelope[ReteachText]:
    return Envelope(data=await reteach.rewrite_bangla(db, user, deps, test_id))
