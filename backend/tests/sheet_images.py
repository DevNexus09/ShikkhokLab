"""Draws answer sheets and 'photographs' them, to test the reading code without real ones."""

import cv2
import numpy as np

from app.pipeline.align import LAYOUT, SCALE, Image, qr_rows, qr_text


def draw_sheet(test_id: str, roll: int, answers: list[str], qr: bool = True) -> Image:
    page = np.full((round(LAYOUT["page"]["h"] * SCALE), 100 * SCALE, 3), 255, np.uint8)
    marks = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_50)
    size = LAYOUT["markers"]["size"] * SCALE
    for i, (x, y) in enumerate(LAYOUT["markers"]["at"]):
        marker = cv2.aruco.generateImageMarker(marks, i, size)
        page[y * SCALE : y * SCALE + size, x * SCALE : x * SCALE + size] = marker[..., None]
    if qr:
        rows = qr_rows(qr_text(test_id, roll))
        code = np.array([[0 if c == "1" else 255 for c in r] for r in rows], np.uint8)
        side = LAYOUT["qr"]["size"] * SCALE
        code = cv2.resize(code, (side, side), interpolation=cv2.INTER_NEAREST).astype(np.uint8)
        x, y = LAYOUT["qr"]["x"] * SCALE, round(LAYOUT["qr"]["y"] * SCALE)
        page[y : y + side, x : x + side] = code[..., None]
    b = LAYOUT["box"]
    for i, answer in enumerate(answers):
        x, y = b["x"] * SCALE, round((b["y"] + i * b["pitch"]) * SCALE)
        corner = (x + b["w"] * SCALE, y + round(b["h"] * SCALE))
        cv2.rectangle(page, (x, y), corner, (0, 0, 0), 4)
        cv2.putText(page, answer, (x + 20, y + 80), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (90, 40, 20), 4)
    return np.asarray(page, np.uint8)


def photograph(
    page: Image, *, seed: int = 0, turn: int = 0, blur: float = 0, shadow: float = 0.35
) -> bytes:
    """A phone photo: on a desk, at an angle, with a shadow and noise. turn = quarter turns."""
    rng = np.random.default_rng(seed)
    w, h = 1500, 2000
    inset = rng.uniform(60, 170, size=(4, 2))
    to = np.array([[0, 0], [w, 0], [w, h], [0, h]]) + inset * [[1, 1], [-1, 1], [-1, -1], [1, -1]]
    size = page.shape[1], page.shape[0]
    flat = np.array([[0, 0], [size[0], 0], size, [0, size[1]]])
    matrix = cv2.getPerspectiveTransform(flat.astype(np.float32), to.astype(np.float32))
    photo = cv2.warpPerspective(page, matrix, (w, h), borderValue=(120, 150, 180)).astype(float)
    photo *= np.linspace(1, 1 - shadow, w)[None, :, None]
    if blur:
        photo = cv2.GaussianBlur(photo, (0, 0), blur)
    photo += rng.normal(0, 4, photo.shape)
    photo = np.rot90(photo, turn)
    ok, data = cv2.imencode(".jpg", np.clip(photo, 0, 255).astype(np.uint8), [1, 80])
    assert ok
    return data.tobytes()
