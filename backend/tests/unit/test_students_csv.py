import unicodedata

import pytest

from app.domain.students_csv import CsvFormatError, parse


def errors(text: str) -> list[str | None]:
    return [r.error for r in parse(text, set())]


def test_reads_excel_files_with_a_byte_order_mark_any_column_order_and_blank_lines() -> None:
    rows = parse('﻿Name,Roll\r\n"Akter, Rina",1\r\n\r\nTomal,2\r\n', {2})

    assert [(r.roll, r.name, r.status) for r in rows] == [
        ("1", "Akter, Rina", "new"),
        ("2", "Tomal", "update"),
    ]
    assert [r.line for r in rows] == [2, 4]


def test_bangla_rolls_are_numbers_and_names_are_stored_nfc() -> None:
    name = "ড়িনা"

    row = parse(f"roll,name,name_bn\n১২,Rina,{unicodedata.normalize('NFD', name)}", set())[0]

    assert row.roll == "12"
    assert row.name_bn == unicodedata.normalize("NFC", name)


@pytest.mark.parametrize("roll", ["", "0", "-1", "1.5", "abc", "1000", "²"])
def test_bad_rolls_are_reported_on_their_row(roll: str) -> None:
    assert errors(f"roll,name\n{roll},Rina") == ["Roll must be a number from 1 to 999."]


def test_repeated_roll_and_missing_name() -> None:
    assert errors("roll,name\n1,Rina\n1,Tomal\n2,\n3") == [
        None,
        "Roll 1 appears more than once.",
        "Name is missing.",
        "Name is missing.",
    ]


@pytest.mark.parametrize("text", ["", "1,Rina", "roll,name", "roll;name\n1;Rina"])
def test_unreadable_files_are_refused(text: str) -> None:
    with pytest.raises(CsvFormatError):
        parse(text, set())
