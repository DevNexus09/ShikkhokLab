"""How good are the reteach packs? (E4) Costs money: about $4 for 20 packs.

LLM_MODE=real ANTHROPIC_API_KEY=... uv run python -m app.ai.eval_reteach OUTPUT_FOLDER

Writes packs for 20 made-up classes, checked as in the app, and saves them for a teacher to rate.
Their target: at least 4 of 5 for "usable tomorrow" on 80% of the packs.
"""

import asyncio
import json
import random
import sys
from pathlib import Path

from app.ai.claude import AIError, AIUsage, build_client
from app.ai.reteach import Brief, BriefGroup, ClaudePackWriter
from app.config import get_settings
from app.db.seed import SEED_DIR, load
from app.domain.groups import SECURE, Group, group_id
from app.domain.reteach import build_pack
from app.schemas.bank import Misconception
from app.services.reteach import checked_draft

PACKS, AT_ONCE, STUDENTS = 20, 4, 40


def made_up_class(number: int, bank: list[Misconception]) -> tuple[Brief, list[Group]]:
    """The same 20 classes every time, so two prompt versions can be compared."""
    chance = random.Random(number)  # noqa: S311  # not a secret
    topic = sorted({b.topic for b in bank})[number % 3]
    entries = [b for b in bank if b.topic == topic]
    held = [b for b in entries if b in chance.sample(entries, chance.randint(2, len(entries)))]
    places = [group_id(b.id) for b in held] + [SECURE]
    seats = [*places, *chance.choices(places, k=STUDENTS - len(places))]
    by_id = {group_id(b.id): b for b in held}
    groups = [
        Group(g, by_id[g].id if g in by_id else None, [f"s{i}" for i in range(seats.count(g))])
        for g in places
    ]
    briefs = [BriefGroup(g.id, len(g.student_ids), by_id.get(g.id)) for g in groups]
    return Brief(topic, 6 + number % 3, briefs), groups


async def main() -> None:
    settings = get_settings()
    if settings.llm_mode == "fake" or settings.anthropic_api_key is None or len(sys.argv) != 2:
        raise SystemExit("Set LLM_MODE=real and ANTHROPIC_API_KEY, and name an output folder.")
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)  # noqa: ASYNC240  # nothing else runs yet
    client = build_client(settings.llm_mode, settings.anthropic_api_key.get_secret_value())
    bank = [Misconception.model_validate(b) for b in load(SEED_DIR, "bank")]
    usages: list[AIUsage] = []
    gate = asyncio.Semaphore(AT_ONCE)

    async def record(usage: AIUsage) -> None:
        usages.append(usage)

    async def one(number: int) -> int | None:
        """Answers that code could not check, or None for no usable pack."""
        brief, groups = made_up_class(number, bank)
        async with gate:
            try:
                draft = await checked_draft(ClaudePackWriter(client, record), brief, groups)
            except (AIError, ValueError) as exc:
                print(f"- pack {number}: {exc}")
                return None
        parts = [[p.model_dump(by_alias=True) for p in part] for part in build_pack(draft, groups)]
        text = json.dumps(parts, ensure_ascii=False, indent=2)
        (folder / f"pack-{number:02d}.json").write_text(text, encoding="utf-8")
        return text.count('"needsReview": true')

    doubts = await asyncio.gather(*(one(n) for n in range(PACKS)))
    usable = [d for d in doubts if d is not None]
    print(f"Usable packs: {len(usable)} of {PACKS} (target all)")
    print(f"Answers left for the teacher to check: {sum(usable)} (target 0)")
    print(f"Cost per pack: ${sum(u.cost_usd for u in usages) / PACKS:.3f} (target $0.20)")
    print("PASSED" if len(usable) == PACKS and not sum(usable) else "NOT PASSED")
    print(f"Now ask a teacher to rate the packs in {folder}.")


if __name__ == "__main__":
    asyncio.run(main())
