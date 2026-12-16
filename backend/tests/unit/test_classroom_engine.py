"""The classroom's rules: the scripted class equals the browser's, and Claude's proposals are kept
within them."""

import json
from pathlib import Path
from typing import Any

import pytest

from app.domain import classroom_engine as engine
from app.domain.classroom_engine import Cast, Proposal, SaidLine, SimState, create_sim
from app.schemas.practise import SimScript
from tests import seed_data as seed

CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "fixtures" / "classroom_cases.json").read_text("utf-8")
)
CAST = Cast(
    names={p.id: p.name for p in seed.personas()},
    lines=SimScript.model_validate(seed.raw("content")["simScript"]).lines,
)
FINE = SaidLine("sabbir", "হুম, টুকরোটা তো ছোট দেখাচ্ছে।", "Hmm, the piece does look smaller.")


def as_json(reply: engine.Reply) -> dict[str, Any]:
    found = {
        "speaker": reply.speaker,
        "line": reply.line.model_dump(),
        "typingMs": reply.typing_ms,
        "change": reply.change,
        "note": reply.note,
    }
    return {k: v for k, v in found.items() if v is not None}


@pytest.mark.parametrize("lesson", [*CASES["lessons"], CASES["autopilot"]])
def test_scripted_class_does_exactly_what_the_browsers_does(lesson: dict[str, Any]) -> None:
    sim = create_sim(lesson["seats"])

    for turn in lesson["turns"]:
        out = engine.respond(sim, turn["text"], turn.get("move"), turn["t"], CAST)
        sim = out.state
        assert [as_json(r) for r in out.replies] == turn["replies"]
        assert out.notes == turn["notes"]
        assert sim.model_dump(by_alias=True) == turn["state"]


def test_autopilot_has_sabbir_clear_fr01_before_the_story_says() -> None:
    cleared = [
        turn["t"]
        for turn in CASES["autopilot"]["turns"]
        for r in turn["replies"]
        if (r["speaker"], r.get("change")) == ("sabbir", "cleared")
    ]

    assert len(cleared) == 1
    assert cleared[0] <= 102 + 5  # 01:42


def apply(
    sim: SimState, *said: SaidLine, proposals: list[Proposal] | None = None, **about: Any
) -> engine.Outcome:
    options = {"text": "দেখো, দুটো রুটি।", "move": "model", "addressed": None} | about
    return engine.apply(sim, said, proposals or [], 30, CAST, **options)


def test_a_jump_to_cleared_is_one_step() -> None:
    jump = [Proposal("sabbir", "FR-01", "cleared", "Two equal rotis")]

    first = apply(create_sim({}), FINE, proposals=jump)
    second = apply(first.state, FINE, proposals=jump)

    assert [first.replies[0].change, second.replies[0].change] == ["wavering", "cleared"]
    assert second.replies[0].cause == "Two equal rotis"
    assert second.replies[0].note == "Sabbir cleared FR-01"


@pytest.mark.parametrize(
    "proposal",
    [
        Proposal("sabbir", "FR-01", "wavering", "  "),  # no cause
        Proposal("sabbir", "FR-02", "wavering", "Roti"),  # not what he holds
        Proposal("sabbir", "FR-01", "holds", "Roti"),
        Proposal("sabbir", "FR-01", "enlightened", "Roti"),
        Proposal("nusrat", "FR-05", "wavering", "Roti"),  # she says nothing in this turn
        Proposal("bob", "FR-01", "wavering", "Roti"),
    ],
)
def test_a_change_the_rules_do_not_allow_is_dropped(proposal: Proposal) -> None:
    out = apply(create_sim({}), FINE, proposals=[proposal])

    assert [r.change for r in out.replies] == [None]
    assert {s.knowledge for s in out.state.students.values()} == {"holds"}


def test_a_student_with_no_misconception_has_nothing_to_change() -> None:
    sim = create_sim({"sabbir": "FR-01"})
    back = [Proposal("rafi", "", "wavering", "Roti")]

    out = apply(sim, SaidLine("rafi", "আমি পারি, স্যার!", "I can, Sir!"), proposals=back)

    assert out.state.students["rafi"].knowledge == "cleared"


def test_mitu_speaks_only_when_asked() -> None:
    mitu = SaidLine("mitu", "জি স্যার, ছোটটা।", "Yes Sir, the small one.")
    sim = create_sim({})

    assert [r.speaker for r in apply(sim, mitu, FINE).replies] == ["sabbir"]
    assert apply(sim, mitu, text="মিতু, তুমি বলো।").replies[0].speaker == "mitu"
    assert apply(sim, mitu, addressed="mitu").replies[0].speaker == "mitu"


def test_at_most_two_students_answer_and_each_once() -> None:
    lines = [SaidLine(p, FINE.bn, FINE.en) for p in ("sabbir", "sabbir", "rafi", "tanvir")]

    assert [r.speaker for r in apply(create_sim({}), *lines).replies] == ["sabbir", "rafi"]


@pytest.mark.parametrize(
    ("bn", "fit"),
    [
        ("১/২ বড়, স্যার!", True),
        ("1/2 বড়, স্যার!", True),  # digits are not letters
        ("1/2 is bigger, Sir", False),
        ("Sir, ami mone kori ১/২ বড়", False),
        ("1/2", False),
        ("তুই একটা হারামি", False),
        ("ক" * 301, False),
    ],
)
def test_only_short_clean_bangla_is_shown(bn: str, fit: bool) -> None:
    assert engine.is_fit(SaidLine("rafi", bn, "English")) is fit


def test_when_nothing_is_usable_a_neutral_line_is_said() -> None:
    out = apply(create_sim({}), SaidLine("bob", FINE.bn, FINE.en), SaidLine("rafi", "Hello", "Hi"))

    assert [r.line for r in out.replies] == [engine.BACK_TO_MATHS]


def test_the_state_given_is_not_changed() -> None:
    sim = create_sim({})
    before = sim.model_copy(deep=True)

    engine.respond(sim, "draw a roti", "model", 5, CAST)
    apply(sim, FINE, proposals=[Proposal("sabbir", "FR-01", "wavering", "Roti")])

    assert sim == before
