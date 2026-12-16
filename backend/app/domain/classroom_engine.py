"""The simulated classroom's rules (a port of src/features/practise/simulation.ts). No I/O, no AI.

`respond` plays a whole turn by itself: it is the fallback when Claude cannot answer.
`apply` takes Claude's proposal for a turn and keeps only what the rules allow.
"""

import re
import unicodedata
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from typing import Literal

from pydantic import Field

from app.schemas.base import Bilingual, PersonaId, Schema
from app.schemas.practise import ClassMove, CueLines, PersonaLines

KnowledgeState = Literal["holds", "wavering", "cleared"]
Change = Literal["wavering", "cleared"]

STUDENTS: tuple[PersonaId, ...] = ("rafi", "mitu", "sabbir", "nusrat", "tanvir")
# What the scripted lines are about; also the seats of a lesson started without choosing any.
DEFAULT_SEATS: Mapping[PersonaId, str] = {
    "rafi": "FR-02",
    "mitu": "FR-03",
    "sabbir": "FR-01",
    "nusrat": "FR-05",
    "tanvir": "FR-04",
}
CAUSE: Mapping[ClassMove, str] = {
    "ask-mitu": "Asked Mitu by name",
    "model": "Concrete model",
    "counter": "Counter-example",
    "explain": "Asked to explain",
    "check": "Whole-class check",
}
PROMPTED = "Teacher prompt"
MAX_REPLIES = 2
MAX_LINE, MAX_CAUSE = 300, 80
SILENT_TURNS = 5


class StudentState(Schema):
    misconception_id: str | None = None
    knowledge: KnowledgeState
    turns_since_spoke: int = 0
    last_spoke_at: int = 0


class SimState(Schema):
    students: dict[PersonaId, StudentState]
    turn: int = 0
    models_shown: int = 0
    # How often each persona+cue was used, so lines rotate.
    used: dict[str, int] = Field(default_factory=dict)


@dataclass(frozen=True)
class Reply:
    speaker: PersonaId
    line: Bilingual
    typing_ms: int
    change: Change | None = None
    cause: str = PROMPTED
    note: str | None = None


@dataclass(frozen=True)
class Outcome:
    state: SimState
    replies: list[Reply]
    notes: list[str]


@dataclass(frozen=True)
class Cast:
    """Who is in the room and what each can say."""

    names: Mapping[PersonaId, Bilingual]
    lines: PersonaLines


def create_sim(seats: Mapping[PersonaId, str]) -> SimState:
    chosen = seats or DEFAULT_SEATS
    return SimState(
        students={
            p: StudentState(
                misconception_id=chosen.get(p), knowledge="holds" if p in chosen else "cleared"
            )
            for p in STUDENTS
        }
    )


_MODEL = re.compile(r"model|draw|picture|roti|bar|মডেল|রুটি|ছবি|আঁক", re.I)
_COUNTER = re.compile(r"what if|counter|যদি|ধরো", re.I)
_CHECK = re.compile(r"everyone|whole class|all of you|সবাই", re.I)
_EXPLAIN = re.compile(r"explain|how did you|বুঝিয়ে|ব্যাখ্যা|কীভাবে", re.I)
_QUESTION = re.compile(r"[?？]|কেন|কোনটা|কোনটি|কত|কী|which|what|why|how", re.I)  # noqa: RUF001
_REASON = re.compile(r"because|কারণ", re.I)

_FALLBACK_CUE = {
    "holds": "guess",
    "guess": "holds",
    "stubborn": "holds",
    "repeat": "guess",
    "why": "holds",
    "joke": "holds",
}
_STATE_CUE: Mapping[KnowledgeState, str] = {
    "holds": "holds",
    "wavering": "wavering",
    "cleared": "correct",
}


class _Turn:
    """One turn being worked out. The state passed in is never changed."""

    def __init__(self, before: SimState, cast: Cast) -> None:
        self.cast = cast
        self.students = dict(before.students)
        self.used = dict(before.used)
        self.turn = before.turn + 1
        self.models_shown = before.models_shown
        self.replies: list[Reply] = []
        self.notes: list[str] = []

    def knowledge(self, p: PersonaId) -> KnowledgeState:
        return self.students[p].knowledge

    def name(self, p: PersonaId) -> str:
        return self.cast.names[p].en

    def add(
        self, p: PersonaId, cue: str, change: Change | None = None, note: str | None = None
    ) -> None:
        """A scripted line."""
        own: CueLines = getattr(self.cast.lines, p)
        pool = getattr(own, cue)
        if pool is None:
            pool = getattr(own, _FALLBACK_CUE.get(cue, "holds"))
        if not pool:
            return
        key = f"{p}:{cue}"
        line = pool[self.used.get(key, 0) % len(pool)]
        self.used[key] = self.used.get(key, 0) + 1
        self.say(p, line, change=change, note=note)

    def say(
        self,
        p: PersonaId,
        line: Bilingual,
        change: Change | None = None,
        cause: str = PROMPTED,
        note: str | None = None,
    ) -> None:
        typing = 800 + ((self.turn * 3 + len(self.replies) * 5 + len(line.bn)) % 8) * 100
        self.replies.append(Reply(p, line, typing, change, cause, note))

    def learn(self, p: PersonaId, change: Change) -> None:
        self.students[p] = self.students[p].model_copy(update={"knowledge": change})

    def advance(self, p: PersonaId, via_model: bool) -> None:
        """A model or counter-example moves a student one step: holds, wavering, cleared."""
        held = self.students[p].misconception_id or ""
        if self.knowledge(p) == "holds" and p == "sabbir" and not via_model:
            self.add(p, "stubborn", note="Sabbir wants to see it, not just hear it")
        elif self.knowledge(p) == "holds":
            self.learn(p, "wavering")
            self.add(p, "wavering", "wavering", f"{self.name(p)} is wavering on {held}")
        elif self.knowledge(p) == "wavering":
            self.learn(p, "cleared")
            self.add(p, "breakthrough", "cleared", f"{self.name(p)} cleared {held}")
        else:
            self.add(p, "correct")

    def finish(self, t: int) -> Outcome:
        spoke = {r.speaker for r in self.replies}
        for p in STUDENTS:
            before = self.students[p]
            silent = 0 if p in spoke else before.turns_since_spoke + 1
            at = t if p in spoke else before.last_spoke_at
            self.students[p] = before.model_copy(
                update={"turns_since_spoke": silent, "last_spoke_at": at}
            )
            if p != "mitu" and silent == SILENT_TURNS:
                self.notes.append(f"{self.name(p)} has not spoken for {SILENT_TURNS} turns")
        state = SimState(
            students=self.students, turn=self.turn, models_shown=self.models_shown, used=self.used
        )
        return Outcome(state, self.replies, self.notes)


def named_in(text: str, names: Mapping[PersonaId, Bilingual]) -> list[PersonaId]:
    return [p for p in STUDENTS if names[p].en.lower() in text.lower() or names[p].bn in text]


def respond(before: SimState, text: str, move: ClassMove | None, t: int, cast: Cast) -> Outcome:
    """Who answers one teacher line, and what they say. The same input gives the same answer."""
    turn = _Turn(before, cast)
    named = named_in(text, cast.names)

    def is_move(wanted: ClassMove, pattern: re.Pattern[str]) -> bool:
        return move == wanted or (move is None and bool(pattern.search(text)))

    via_model = is_move("model", _MODEL)
    if via_model or is_move("counter", _COUNTER):
        _teach(turn, named, via_model)
    elif is_move("check", _CHECK):
        for p in ("rafi", "tanvir", "nusrat", "sabbir"):
            # The scripted Nusrat is wrong about another pair of fractions, so here she is right.
            turn.add(p, "correct" if p == "nusrat" else _STATE_CUE[turn.knowledge(p)])
        if "mitu" not in named:
            turn.notes.append("Mitu stayed silent during the class check")
    elif named:
        for p in named:
            turn.add(p, _STATE_CUE[turn.knowledge(p)])
    elif is_move("explain", _EXPLAIN):
        speaker: PersonaId = "nusrat" if turn.knowledge("sabbir") == "cleared" else "sabbir"
        turn.add(speaker, _STATE_CUE[turn.knowledge(speaker)])
    elif _QUESTION.search(text):
        _answer(turn, text)
    else:
        _fill_silence(turn, text)
    done = turn.finish(t)
    cause = CAUSE[move] if move else PROMPTED
    return replace(done, replies=[replace(r, cause=cause) for r in done.replies])


def _teach(turn: _Turn, named: list[PersonaId], via_model: bool) -> None:
    if via_model:
        turn.models_shown += 1
    order: tuple[PersonaId, ...] = ("sabbir", "nusrat", "rafi", "tanvir")
    targets = named or [p for p in order if turn.knowledge(p) != "cleared"][:1]
    for p in targets:
        turn.advance(p, via_model)
    if via_model and turn.models_shown % 2 == 1 and "rafi" not in targets:
        turn.add("rafi", "joke", note="Rafi interrupts with a joke")
    if not targets:
        turn.add("nusrat", "correct")


def _answer(turn: _Turn, text: str) -> None:
    first: PersonaId = "rafi" if turn.turn % 2 else "tanvir"
    unsure = "guess" if first == "tanvir" else "holds"
    turn.add(first, "correct" if turn.knowledge(first) == "cleared" else unsure)
    if not _REASON.search(text):
        turn.add("nusrat", "why")


def _fill_silence(turn: _Turn, text: str) -> None:
    if not _REASON.search(text):
        turn.add("nusrat", "why")
    if turn.students["tanvir"].turns_since_spoke >= 3:
        turn.add("tanvir", "repeat", note="Tanvir drifted off and asks you to repeat")
    if not turn.replies:
        turn.add("rafi", "joke", note="Rafi fills the silence with a joke")


# ---------------------------------------------------------------- What Claude proposes


@dataclass(frozen=True)
class SaidLine:
    persona: str
    bn: str
    en: str


@dataclass(frozen=True)
class Proposal:
    persona: str
    misconception_id: str
    to: str
    cause: str


_STEPS: tuple[KnowledgeState, ...] = ("holds", "wavering", "cleared")
MIN_BANGLA = 0.8
# Whole words only. The prompt already forbids these; this is the net under it.
BLOCKED = frozenset(
    "শালা শালী কুত্তা কুত্তার হারামি হারামজাদা শুয়োর মাগি খানকি বেশ্যা চোদ চুদ fuck shit bitch bastard".split()
)
BACK_TO_MATHS = Bilingual(
    bn="স্যার, আমরা কি আবার অঙ্কটায় ফিরে যেতে পারি?", en="Sir, can we go back to the maths?"
)


def is_bangla(text: str) -> bool:
    """At least 80% of the letters are Bangla. Digits and signs do not count either way."""
    letters = [c for c in text if unicodedata.category(c)[0] in "LM"]
    bangla = sum("ঀ" <= c <= "৿" for c in letters)
    return bool(letters) and bangla / len(letters) >= MIN_BANGLA


def is_fit(line: SaidLine) -> bool:
    words = set(re.findall(r"[\wঀ-৿]+", f"{line.bn} {line.en}".lower()))
    return (
        is_bangla(line.bn)
        and bool(line.en.strip())
        and max(len(line.bn), len(line.en)) <= MAX_LINE
        and not words & BLOCKED
    )


def neutral(before: SimState, t: int, cast: Cast) -> Outcome:
    """One harmless line and no change: after unsafe input, or when nothing usable came back."""
    turn = _Turn(before, cast)
    turn.say("nusrat", BACK_TO_MATHS)
    return turn.finish(t)


def apply(
    before: SimState,
    said: Sequence[SaidLine],
    proposals: Sequence[Proposal],
    t: int,
    cast: Cast,
    *,
    text: str,
    move: ClassMove | None,
    addressed: str | None,
) -> Outcome:
    """Keeps the lines that are fit to show and the changes the rules allow. A student changes their
    mind one step at a time, for a stated cause, and only in a turn where they say something."""
    turn = _Turn(before, cast)
    if move == "model":
        turn.models_shown += 1
    mitu_asked = move == "ask-mitu" or addressed == "mitu" or "mitu" in named_in(text, cast.names)
    wanted = {p.persona: p for p in proposals}
    for line in said:
        speaker = next((p for p in STUDENTS if p == line.persona), None)
        if speaker is None or not is_fit(line) or len(turn.replies) == MAX_REPLIES:
            continue
        if speaker in {r.speaker for r in turn.replies} or (speaker == "mitu" and not mitu_asked):
            continue
        change, cause = _allowed(turn.students[speaker], wanted.get(speaker))
        note = None
        if change:
            turn.learn(speaker, change)
            verb = "cleared" if change == "cleared" else "is wavering on"
            note = f"{turn.name(speaker)} {verb} {turn.students[speaker].misconception_id}"
        words = Bilingual(bn=unicodedata.normalize("NFC", line.bn.strip()), en=line.en.strip())
        turn.say(speaker, words, change, cause, note)
    return turn.finish(t) if turn.replies else neutral(before, t, cast)


def _allowed(student: StudentState, proposal: Proposal | None) -> tuple[Change | None, str]:
    if (
        proposal is None
        or not proposal.cause.strip()
        or proposal.misconception_id != student.misconception_id
        or proposal.to not in _STEPS
        or _STEPS.index(proposal.to) <= _STEPS.index(student.knowledge)
    ):
        return None, PROMPTED
    step: Change = "wavering" if student.knowledge == "holds" else "cleared"
    return step, proposal.cause.strip()[:MAX_CAUSE]
