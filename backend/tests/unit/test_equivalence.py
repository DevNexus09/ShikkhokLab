import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.equivalence import same_answer, tidy, value

SAME = [
    ("1/2", "1/2"), ("১/২", "1/2"), ("2/4", "1/2"), ("০.৫", "0.5"), ("1 1/2", "3/2"),
    (".5", "0.5"), ("0.50", "0.5"), ("2:4", "1:2"), ("0.5", "1/2"), ("৩/৪", "6/8"),
    ("10/20", "1/2"), ("3", "3.0"), ("3.", "3"), ("12/4", "3"), ("৩", "3"),
    (" 1 / 2 ", "1/2"), ("1⁄2", "1/2"), ("1∕2", "1/2"), ("−1/2", "-1/2"), ("–3", "-3"),  # noqa: RUF001
    ("১ ১/২", "1.5"), ("2 2/4", "5/2"), ("0.25", "1/4"), ("25.0", "25"), ("1.20", "1.2"),
    ("আধা", "1/2"), ("অর্ধেক", "0.5"), ("দেড়", "3/2"), ("আড়াই", "2.5"), ("পৌনে এক", "3/4"),
    ("এক তৃতীয়াংশ", "1/3"), ("দুই তৃতীয়াংশ", "4/6"), ("half", "1/2"), ("সিকি", "1/4"),
    ("Yes", "yes"), ("হ্যাঁ", "Yes"), ("না", "No"), ("NO.", "No"), ("সমান", "Same"),
    ("equal", "Same"), ("কম", "Less"), ("less than", "Less"), ("বেশি", "More"), ("বড়", "more"),
    ("Not necessarily", "not  necessarily"), ("Yes, 1/4", "yes , 2/8"),
    ("1/8, 1/4, 1/2", "1/8,1/4,1/2"), ("১/৮, ১/৪, ১/২", "1/8, 1/4, 1/2"),
    ("1/8 < 1/4 < 1/2", "1/8, 1/4, 1/2"), ("1/8; 1/4; 1/2", "1/8, 2/8, 0.5"),
    ("5 cm", "5"), ("৫ টাকা", "5"), ("৩টি", "3"), ("2.5 kg", "5/2"), ("3 : 6", "1:2"),
    ("0.072, 0.65, 0.7", "0.072, 0.650, 0.70"),
]  # fmt: skip
DIFFERENT = [
    ("1/2", "1/3"), ("2/5", "5/6"), ("6/15", "6/5"), ("3", "30"), ("0.30", "3"),
    ("2.50", "25"), ("0.12", "1.2"), ("3.12", "4.2"), ("1/2, 1/4, 1/8", "1/8, 1/4, 1/2"),
    ("1/2, 1/4", "1/2"), ("1:2", "2:1"), ("1:2", "1/2"), ("Yes", "No"), ("Less", "More"),
    ("No", "Not necessarily"), ("Yes", "Yes, 1/4"), ("1/0", "0"), ("1/0", "1/2"), ("", "0"),
    ("1 1/2", "11/2"), ("-1/2", "1/2"), ("5", "S"), ("abc", "abd"), ("0:0", "1:2"), ("1:0", "1:2"),
    ("Same", "3/4"), ("12", "1 2"), ("1.2.3", "1.2"),
]  # fmt: skip


@pytest.mark.parametrize(("a", "b"), SAME)
def test_same(a: str, b: str) -> None:
    assert same_answer(a, b) and same_answer(b, a)


@pytest.mark.parametrize(("a", "b"), DIFFERENT)
def test_different(a: str, b: str) -> None:
    assert not same_answer(a, b) and not same_answer(b, a)


def test_there_are_at_least_80_cases() -> None:
    assert len(SAME) + len(DIFFERENT) >= 80


def test_ratios_can_be_required_in_their_exact_form() -> None:
    assert not same_answer("2:4", "1:2", ratios=False)
    assert same_answer("১:২", "1:2", ratios=False)


def test_division_by_zero_is_not_a_number() -> None:
    assert value("1/0") is None


def test_tidy_keeps_what_the_student_meant() -> None:
    assert tidy("  Yes,  ১/৪ ") == "Yes, 1/4"


@given(st.integers(0, 99), st.integers(1, 99), st.integers(1, 20))
def test_scaling_a_fraction_changes_nothing(a: int, b: int, k: int) -> None:
    assert same_answer(f"{k * a}/{k * b}", f"{a}/{b}")


@given(st.integers(0, 10**6))
def test_bangla_digits_round_trip(n: int) -> None:
    bangla = str(n).translate(str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯"))
    assert tidy(bangla) == str(n)


@given(st.text(max_size=20), st.text(max_size=20))
def test_any_text_is_safe(a: str, b: str) -> None:
    assert same_answer(a, b) == same_answer(b, a)
    assert same_answer(a, a)
