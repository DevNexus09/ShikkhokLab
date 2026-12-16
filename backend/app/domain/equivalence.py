"""Decides when two written answers mean the same: ১/২, 1/2, 2/4 and 0.5 are one answer."""

import re
import unicodedata
from fractions import Fraction

# Ways students write the same word, in English and Bangla.
WORDS = {
    "yes": ("yes", "y", "হ্যাঁ", "হ্যা", "হাঁ", "হা", "জি"),
    "no": ("no", "n", "না"),
    "same": ("same", "equal", "they are equal", "they are the same", "সমান", "একই"),
    "less": ("less", "less than", "smaller", "কম", "ছোট"),
    "more": ("more", "more than", "bigger", "greater", "বেশি", "বড়"),
    "not necessarily": ("not necessarily", "maybe not", "নাও হতে পারে", "নিশ্চিত নয়"),
}
# Bangla fraction words.
WORD_VALUES = {
    "আধা": Fraction(1, 2),
    "অর্ধেক": Fraction(1, 2),
    "half": Fraction(1, 2),
    "পোয়া": Fraction(1, 4),
    "সিকি": Fraction(1, 4),
    "quarter": Fraction(1, 4),
    "পৌনে এক": Fraction(3, 4),
    "দেড়": Fraction(3, 2),
    "আড়াই": Fraction(5, 2),
    "এক তৃতীয়াংশ": Fraction(1, 3),
    "দুই তৃতীয়াংশ": Fraction(2, 3),
    "এক চতুর্থাংশ": Fraction(1, 4),
    "তিন চতুর্থাংশ": Fraction(3, 4),
}
UNITS = ("টি", "টা", "টাকা", "cm", "m", "kg", "g", "tk", "taka", "সেমি", "মিটার", "কেজি", "গ্রাম")

_SYMBOLS = str.maketrans({"−": "-", "–": "-", "÷": "/", "⁄": "/", "∕": "/", "：": ":", "।": " "})  # noqa: RUF001
_FRACTION = re.compile(r"(-?)(?:(\d+)\s+)?(\d+)\s*/\s*(\d+)")
_DECIMAL = re.compile(r"-?(?:\d+(?:\.\d*)?|\.\d+)")
_RATIO = re.compile(r"(\d+(?:\.\d+)?)\s*:\s*(\d+(?:\.\d+)?)")


def normalize(text: str) -> str:
    """Latin digits, plain symbols, single spaces, lower case. The form that is stored and shown
    keeps its case (see `tidy`)."""
    return tidy(text).lower().rstrip(".") if not _DECIMAL.fullmatch(tidy(text)) else tidy(text)


def tidy(text: str) -> str:
    """What the student wrote, with Bangla digits as 0-9 and stray spaces removed."""
    text = unicodedata.normalize("NFC", text)
    latin = "".join(str(unicodedata.digit(c)) if c.isdecimal() else c for c in text)
    return " ".join(latin.translate(_SYMBOLS).split())


def _key(text: str) -> str:
    """A word answer reduced to its English meaning, when known."""
    plain = unicodedata.normalize("NFC", normalize(text))
    for meaning, ways in WORDS.items():
        if plain in {unicodedata.normalize("NFC", w) for w in ways}:
            return meaning
    return plain


def value(text: str) -> Fraction | None:
    """The number an answer stands for: 1/2, 1 1/2, .5, ৩, 7 cm, দেড়. None if it is not one."""
    plain = normalize(text)
    for word, number in WORD_VALUES.items():
        if plain == unicodedata.normalize("NFC", word):
            return number
    for unit in UNITS:
        if plain.endswith(unit):
            plain = plain.removesuffix(unit).strip()
            break
    if found := _FRACTION.fullmatch(plain):
        sign, whole, top, bottom = found.groups()
        if int(bottom) == 0:
            return None
        number = Fraction(int(whole or 0)) + Fraction(int(top), int(bottom))
        return -number if sign else number
    if _DECIMAL.fullmatch(plain):
        return Fraction(plain)
    return None


def _ratio(text: str) -> tuple[Fraction, Fraction] | None:
    found = _RATIO.fullmatch(normalize(text))
    return (Fraction(found.group(1)), Fraction(found.group(2))) if found else None


def _parts(text: str) -> list[str]:
    """A list of answers: '1/8, 1/4, 1/2' or '1/8 < 1/4 < 1/2'."""
    return [p for p in re.split(r"\s*[,;<،]\s*", normalize(text)) if p]


def same_answer(a: str, b: str, *, ratios: bool = True) -> bool:
    """Whether two answers mean the same. With ratios=True, 2:4 equals 1:2."""
    if _key(a) == _key(b):
        return True
    left, right = _parts(a), _parts(b)
    if len(left) > 1 or len(right) > 1:
        return len(left) == len(right) and all(
            same_answer(x, y, ratios=ratios) for x, y in zip(left, right, strict=True)
        )
    if (ra := _ratio(a)) and (rb := _ratio(b)):
        return ratios and ra[0] * rb[1] == ra[1] * rb[0] and (ra[1] == 0) == (rb[1] == 0)
    va, vb = value(a), value(b)
    return va is not None and va == vb
