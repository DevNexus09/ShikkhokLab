import struct
import zlib

import cv2
import numpy as np
import pytest

from app.pipeline import align
from app.pipeline.align import SCALE, SheetCode, SheetError, straighten
from tests.sheet_images import draw_sheet, photograph

TEST_ID = "t-0123456789abcdef01234567"
ANSWERS = ["1/2", "5/6", "1/4", "No", "4", "7/8", "1/8, 1/4, 1/2", "5/6", "6/5", "Yes"]
MAX_OFFSET = 4 / 1600 * 100 * SCALE  # 4 px on a 1600 px page


@pytest.fixture(scope="module")
def page() -> align.Image:
    return draw_sheet(TEST_ID, 12, ANSWERS)


def offset(found: align.Image, drawn: align.Image) -> float:
    """How far a box moved, in pixels, by matching the two pictures."""
    a, b = (cv2.cvtColor(x, cv2.COLOR_BGR2GRAY).astype(np.float32) for x in (found, drawn))
    (dx, dy), _ = cv2.phaseCorrelate(a, b)
    return float(np.hypot(dx, dy))


@pytest.mark.parametrize("seed", range(30))
def test_boxes_are_found_in_tilted_shadowed_photos(page: align.Image, seed: int) -> None:
    photo = photograph(page, seed=seed, turn=seed % 4, blur=(seed % 3) * 0.7, shadow=seed % 5 / 8)

    found = straighten(photo)

    assert found.code == SheetCode(TEST_ID, 12)
    for number in (1, 7, 10):
        assert offset(align.box(found.image, number), align.box(page, number)) <= MAX_OFFSET


def refused(photo: bytes) -> str:
    with pytest.raises(SheetError) as caught:
        straighten(photo)
    return caught.value.reason


def test_blurry_photo_is_refused(page: align.Image) -> None:
    assert refused(photograph(page, blur=4.5)) == "blurry"


def test_photo_without_a_sheet_is_refused() -> None:
    blank = np.full((2000, 1500, 3), 200, np.uint8)
    assert refused(align.png(blank)) == "no_markers"


@pytest.mark.parametrize("data", [b"", b"not an image", b"\xff\xd8\xff"])
def test_broken_files_are_refused(data: bytes) -> None:
    assert refused(data) == "not_an_image"


def test_a_small_file_that_unpacks_to_a_huge_picture_is_refused() -> None:
    """Nearly 100 million black pixels in about 100 KB."""

    def chunk(kind: bytes, body: bytes) -> bytes:
        return (
            struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
        )

    side = 9999
    header = struct.pack(">IIBBBBB", side, side, 8, 0, 0, 0, 0)
    rows = zlib.compress(bytes((side + 1) * side), 9)
    bomb = (
        b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", rows) + chunk(b"IEND", b"")
    )

    assert len(bomb) < 200_000
    assert refused(bomb) == "not_an_image"


def test_one_covered_corner_is_fine_and_two_are_not(page: align.Image) -> None:
    one, two = page.copy(), page.copy()
    for picture in (one, two):
        picture[:200, :200] = 255
    two[:200, -200:] = 255

    assert straighten(photograph(one)).code == SheetCode(TEST_ID, 12)
    assert refused(photograph(two)) == "no_markers"


def test_sheet_without_a_readable_code_is_still_straightened() -> None:
    found = straighten(photograph(draw_sheet(TEST_ID, 12, ANSWERS, qr=False)))

    assert found.code is None


def test_sheet_from_an_older_layout_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(align, "QR_PREFIX", "SL1")
    old = draw_sheet(TEST_ID, 12, ANSWERS)
    monkeypatch.undo()

    assert refused(photograph(old)) == "old_sheet"
