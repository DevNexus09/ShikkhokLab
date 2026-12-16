"""Rounding exactly as the frontend mock does, so numbers match to the digit."""

import math


def js_round(x: float) -> int:
    """JavaScript Math.round: halves go up (2.5 -> 3, -2.5 -> -2). Python's round() goes to even."""
    return math.floor(x + 0.5)


def round1(x: float) -> float:
    """One decimal place, as Math.round(x * 10) / 10."""
    return js_round(x * 10) / 10


def mean(xs: list[float]) -> float:
    """0 for an empty list: a new teacher or school has no scores yet."""
    return sum(xs) / len(xs) if xs else 0
