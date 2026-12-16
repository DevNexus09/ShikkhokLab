"""Reads a class list pasted or exported from a spreadsheet: roll, name, name_bn (optional)."""

import csv
import io
import unicodedata

from app.schemas.account import ImportRow

MAX_ROLL = 999
MAX_NAME = 120


class CsvFormatError(ValueError):
    """The file as a whole cannot be read. The message is safe to show."""


def parse(text: str, existing_rolls: set[int]) -> list[ImportRow]:
    """One result per data row. Rolls may use Bangla digits; names come back NFC-normalized."""
    text = unicodedata.normalize("NFC", text.removeprefix("﻿"))
    reader = csv.reader(io.StringIO(text, newline=""))
    try:
        lines = [(reader.line_num, [c.strip() for c in row]) for row in reader if any(row)]
    except csv.Error as exc:
        raise CsvFormatError("This file could not be read as CSV.") from exc
    header = [c.lower() for c in lines[0][1]] if lines else []
    if "roll" not in header or "name" not in header:
        raise CsvFormatError("The first row must have the columns roll, name and name_bn.")
    if len(lines) == 1:
        raise CsvFormatError("The file has no students.")
    rows: list[ImportRow] = []
    seen: set[int] = set()
    for line, cells in lines[1:]:
        by_name = dict(zip(header, cells, strict=False))
        roll, name, name_bn = (by_name.get(k, "") for k in ("roll", "name", "name_bn"))
        number = int(roll) if roll.isdecimal() and len(roll) <= len(str(MAX_ROLL)) else 0
        error = None
        if number < 1:
            error = f"Roll must be a number from 1 to {MAX_ROLL}."
        elif number in seen:
            error = f"Roll {number} appears more than once."
        elif not name:
            error = "Name is missing."
        elif max(len(name), len(name_bn)) > MAX_NAME:
            error = f"Name is longer than {MAX_NAME} letters."
        seen.add(number)
        status = "error" if error else "update" if number in existing_rolls else "new"
        rows.append(
            ImportRow(
                line=line,
                roll=str(number) if number else roll[:20],
                name=name[:MAX_NAME],
                name_bn=name_bn[:MAX_NAME],
                status=status,
                error=error,
            )
        )
    return rows
