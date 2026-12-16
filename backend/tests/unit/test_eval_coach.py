from app.ai.eval_coach import Report, mentor_marks
from app.db import models as m


def test_a_review_without_changes_means_the_mentor_agreed() -> None:
    row = m.PracticeSession(
        coach_score={"items": [{"key": "clarity", "score": 4}, {"key": "cleared", "score": 2}]},
        mentor_score={"adjustments": [{"key": "cleared", "score": 5, "reason": ""}]},
    )

    assert mentor_marks(row) == {"clarity": 4, "cleared": 5}


def test_report_passes_only_near_the_mentor_and_with_real_quotes() -> None:
    close = {"clarity": [(4, 4)] * 17 + [(1, 5)] * 3}
    far = {"clarity": [(4, 4)] * 16 + [(1, 5)] * 4}

    assert Report(20, close, 0).within_one == 0.85
    assert Report(20, close, 0).mean_error("clarity") == 0.6
    assert Report(20, close, 0).passed
    assert not Report(20, close, 1).passed
    assert not Report(20, far, 0).passed
    assert not Report(0, {}, 0).passed
