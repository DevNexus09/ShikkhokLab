from pathlib import Path

import pytest
from pydantic import TypeAdapter

from tests.golden import SCHEMAS, function_and_arg, golden_files, load_golden


def test_every_golden_function_has_a_schema() -> None:
    names = {function_and_arg(p)[0] for p in golden_files()}

    assert names - SCHEMAS.keys() == set()
    assert len(golden_files()) == 77


@pytest.mark.parametrize("path", golden_files(), ids=lambda p: p.stem)
def test_golden_round_trips_through_its_schema(path: Path) -> None:
    adapter = TypeAdapter(SCHEMAS[function_and_arg(path)[0]])
    golden = load_golden(path)

    parsed = adapter.validate_python(golden)

    assert adapter.dump_python(parsed, mode="json", by_alias=True) == golden
