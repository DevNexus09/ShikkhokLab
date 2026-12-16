from dataclasses import replace

import pytest

from app.domain import rubric
from app.domain.rubric import LABELS, InvalidMarks, Marks
from app.schemas.practise import KeyMoment, RubricEvidence, RubricItem, TranscriptTurn
from tests import seed_data as seed

TURNS = [
    TranscriptTurn(id="s-0", t=0, speaker="teacher", bn="কোনটা বড়?", en="Which is bigger?"),
    TranscriptTurn(id="s-1", t=4, speaker="sabbir", bn="১/৩ বড়।", en="1/3 is bigger."),
]


def marks(*scores: int, quote: str = "Which is", t: int = 0) -> Marks:
    evidence = [RubricEvidence(t=t, quote=quote)]
    items = [
        RubricItem.model_validate(
            {"key": key, "label": "", "score": score, "comment": "", "evidence": evidence}
        )
        for key, score in zip(reversed(LABELS), scores, strict=True)
    ]
    return Marks(items=items, strength="S", next_step="N", moments=[])


def test_average_is_worked_out_here_and_rounded_to_one_place() -> None:
    score = rubric.final_score(marks(5, 4, 4, 4, 4), TURNS)

    assert score.overall == 4.2
    assert [(i.key, i.label) for i in score.items] == list(LABELS.items())


@pytest.mark.parametrize(
    ("quote", "t", "said"),
    [
        ("Which is bigger?", 0, True),
        ("bigger", 4, True),
        ("১/৩ বড়", 4, True),
        ("Which is bigger?", 4, False),  # said, but not then
        ("which is bigger?", 0, False),
        ("Which ... bigger?", 0, False),
        ("Which is bigger?", 2, False),  # nobody spoke then
        (" ", 0, False),
    ],
)
def test_a_quote_must_be_exactly_what_was_said_then(quote: str, t: int, said: bool) -> None:
    found = marks(3, 3, 3, 3, 3, quote=quote, t=t)

    assert bool(rubric.wrong_quotes(found.items, TURNS)) is not said
    kept = rubric.final_score(found, TURNS).items[0].evidence
    assert len(kept) == int(said)


def test_an_area_missing_or_marked_twice_is_refused() -> None:
    good = marks(3, 3, 3, 3, 3)

    for items in (good.items[1:], [*good.items, good.items[0]]):
        with pytest.raises(InvalidMarks):
            rubric.final_score(replace(good, items=items), TURNS)


def test_moments_are_tied_to_the_turn_at_their_time() -> None:
    def moment(t: int) -> KeyMoment:
        return KeyMoment(id="", t=t, type="breakthrough", title="T", description="D", turn_id="")

    found = replace(marks(3, 3, 3, 3, 3), moments=[moment(4), moment(99), moment(0)])

    linked = rubric.linked_moments("s", found, TURNS)

    assert [(k.id, k.t, k.turn_id) for k in linked] == [("km-s-0", 0, "s-0"), ("km-s-4", 4, "s-1")]


def test_the_demo_schools_own_marks_pass() -> None:
    for s in seed.sessions():
        own = Marks(
            items=s.coach_score.items,
            strength=s.coach_score.strength,
            next_step=s.coach_score.next_step,
            moments=[],
        )
        assert rubric.final_score(own, s.transcript).overall == s.coach_score.overall
