"""Straightens a photo of an answer sheet and cuts out its answer boxes. No AI, no I/O."""

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

import numpy as np
from numpy.typing import NDArray

# A few MB can unpack to many GB. OpenCV refuses bigger pictures, but reads this only at import.
MAX_PIXELS = 50_000_000
os.environ["OPENCV_IO_MAX_IMAGE_PIXELS"] = str(MAX_PIXELS)

import cv2  # noqa: E402

Image = NDArray[np.uint8]

LAYOUT: dict[str, Any] = json.loads(
    Path(__file__).with_name("sheet_layout.json").read_text(encoding="utf-8")
)
QR_PREFIX = f"SL{LAYOUT['version']}"
QR_MODULES = (29, 25)  # squares per side for our ids; real tests always need 29
SCALE = 16  # pixels per layout unit on the straightened page: 1600 px wide
MIN_MARKERS = 3  # a thumb may cover one corner
MAX_SIDE = 4000  # bigger photos are shrunk first
# Variance of the Laplacian over the printed corner markers, measured on the straightened page.
MIN_SHARPNESS = 60.0
BOX_INSET = 0.35  # units, to leave the printed border out of the crop

Failure = Literal["not_an_image", "no_markers", "blurry", "no_qr", "old_sheet"]


@dataclass(frozen=True)
class SheetCode:
    test_id: str
    roll: int


@dataclass(frozen=True)
class Page:
    """A straightened, readable page. `code` is None when its QR code could not be read."""

    image: Image
    code: SheetCode | None


class SheetError(Exception):
    def __init__(self, reason: Failure) -> None:
        super().__init__(reason)
        self.reason = reason


def qr_text(test_id: str, roll: int) -> str:
    return f"{QR_PREFIX}|{test_id}|{roll}"


def qr_rows(text: str) -> list[str]:
    """The QR code as rows of 0 and 1 (1 = black), without its white border, for the browser."""
    picture = cv2.QRCodeEncoder.create().encode(text)
    dark = picture == 0
    rows, cols = np.flatnonzero(dark.any(axis=1)), np.flatnonzero(dark.any(axis=0))
    inner = dark[rows[0] : rows[-1] + 1, cols[0] : cols[-1] + 1]
    return ["".join("1" if cell else "0" for cell in row) for row in inner]


def _decode(data: bytes) -> Image:
    try:
        image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR) if data else None
    except cv2.error:  # too many pixels, or a file made to break the decoder
        image = None
    if image is None:
        raise SheetError("not_an_image")
    longest = max(image.shape[:2])
    if longest > MAX_SIDE:
        factor = MAX_SIDE / longest
        image = cv2.resize(image, None, fx=factor, fy=factor, interpolation=cv2.INTER_AREA)
    return np.asarray(image, np.uint8)


def _straighten(photo: Image) -> Image:
    """Uses the four corner markers; each has its own pattern, so any rotation works."""
    detector = cv2.aruco.ArucoDetector(cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50))
    corners, ids, _ = detector.detectMarkers(cv2.cvtColor(photo, cv2.COLOR_BGR2GRAY))
    size, places = LAYOUT["markers"]["size"], LAYOUT["markers"]["at"]
    seen, target = [], []
    for quad, marker in zip(corners, [] if ids is None else ids.ravel(), strict=False):
        if marker >= len(places):
            continue
        x, y = places[int(marker)]
        seen.append(quad.reshape(4, 2))
        target.append([[x, y], [x + size, y], [x + size, y + size], [x, y + size]])
    if len(seen) < MIN_MARKERS:
        raise SheetError("no_markers")
    matrix, _ = cv2.findHomography(
        np.concatenate(seen).astype(np.float32),
        np.concatenate(target).astype(np.float32) * SCALE,
        cv2.RANSAC,
        SCALE / 2,
    )
    if matrix is None:
        raise SheetError("no_markers")
    width, height = LAYOUT["page"]["w"] * SCALE, round(LAYOUT["page"]["h"] * SCALE)
    return np.asarray(cv2.warpPerspective(photo, matrix, (width, height)), np.uint8)


def _cut(page: Image, x: float, y: float, w: float, h: float) -> Image:
    return page[
        round(y * SCALE) : round((y + h) * SCALE), round(x * SCALE) : round((x + w) * SCALE)
    ]


def sharpness(page: Image) -> float:
    """Median over the corner markers: they are always the same, so the number is comparable."""
    size = LAYOUT["markers"]["size"]
    gray = cv2.cvtColor(page, cv2.COLOR_BGR2GRAY)
    return float(
        np.median(
            [
                cv2.Laplacian(_cut(np.asarray(gray, np.uint8), x, y, size, size), cv2.CV_64F).var()
                for x, y in LAYOUT["markers"]["at"]
            ]
        )
    )


def _decode_squares(area: Image, margin: float, modules: int) -> str:
    """Reads the code square by square. The page is straight, so every square is at a known place;
    that is surer than searching the photo for the code's shape."""
    size = LAYOUT["qr"]["size"]
    middles = ((margin + (np.arange(modules) + 0.5) * size / modules) * SCALE).astype(int)
    cells = cv2.GaussianBlur(area, (5, 5), 0)[np.ix_(middles, middles)].astype(np.uint8)
    _, clean = cv2.threshold(cells, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    framed = cv2.copyMakeBorder(clean, 4, 4, 4, 4, cv2.BORDER_CONSTANT, value=(255,))
    side = 8  # pixels per square in the redrawn code
    picture = cv2.resize(framed, None, fx=side, fy=side, interpolation=cv2.INTER_NEAREST)
    detector = cv2.QRCodeDetector()
    for edge in (0.0, 0.5, 1.0):  # whether the corner is the last pixel or the one after it
        a, b = 4 * side, (4 + modules) * side - edge
        text, _ = detector.decode(picture, np.array([[[a, a], [b, a], [b, b], [a, b]]], np.float32))
        if text:
            return text
    return ""


def _read_code(page: Image) -> SheetCode | None:
    qr, margin = LAYOUT["qr"], 1.5
    side = qr["size"] + 2 * margin
    area = _cut(page, qr["x"] - margin, qr["y"] - margin, side, side)
    gray = np.asarray(cv2.cvtColor(area, cv2.COLOR_BGR2GRAY), np.uint8)
    texts = [_decode_squares(gray, margin, modules) for modules in QR_MODULES]
    texts.append(cv2.QRCodeDetector().detectAndDecode(gray)[0])
    for text in texts:
        parts = text.split("|")
        if len(parts) != 3 or not parts[0].startswith("SL") or not parts[2].isdecimal():
            continue
        if parts[0] != QR_PREFIX:
            raise SheetError("old_sheet")
        return SheetCode(test_id=parts[1], roll=int(parts[2]))
    return None


def straighten(data: bytes) -> Page:
    """Raises SheetError when the photo cannot be used at all and must be taken again."""
    page = _straighten(_decode(data))
    if sharpness(page) < MIN_SHARPNESS:
        raise SheetError("blurry")
    return Page(image=page, code=_read_code(page))


def box(page: Image, number: int) -> Image:
    """The answer box of question `number` (1-based), without its printed border."""
    b = LAYOUT["box"]
    return _cut(
        page,
        b["x"] + BOX_INSET,
        b["y"] + (number - 1) * b["pitch"] + BOX_INSET,
        b["w"] - 2 * BOX_INSET,
        b["h"] - 2 * BOX_INSET,
    )


def enhance(crop: Image) -> Image:
    """The second version of a box that the reader sees: gray, with faint pencil made darker."""
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)
    return np.asarray(cv2.createCLAHE(clipLimit=3.0, tileGridSize=(4, 4)).apply(gray), np.uint8)


def from_png(data: bytes) -> Image:
    """A box saved with png()."""
    return _decode(data)


def png(image: Image) -> bytes:
    ok, data = cv2.imencode(".png", image)
    if not ok:
        raise ValueError("could not encode the image")
    return data.tobytes()
