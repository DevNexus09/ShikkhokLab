/**
 * Where everything sits on the printed answer sheet. One unit is 1% of the page width (2.1 mm), so
 * the sheet scales to any size. `npm run golden` copies this to backend/app/pipeline/sheet_layout.json
 * for the code that reads the photos. Changing it makes sheets already printed unreadable: raise
 * `version`, which is printed in the QR code, so old sheets are refused with a clear reason.
 */
export const SHEET_LAYOUT = {
  version: 2,
  page: { w: 100, h: 141.2 },
  /** Top-left corner of each marker: top left, top right, bottom right, bottom left. */
  markers: {
    size: 7,
    at: [
      [4, 4],
      [89, 4],
      [89, 130],
      [4, 130],
    ],
  },
  qr: { x: 10, y: 12.5, size: 15 },
  /** Answer boxes, one per question, `pitch` apart. */
  box: { x: 64, y: 31, w: 26, h: 7.5, pitch: 9.7 },
} as const

/**
 * ArUco markers 0 to 3 of OpenCV's DICT_4X4_50 ('1' = black), in the order of `markers.at`. The
 * scanner finds these to straighten the photo, and can tell which way up the page is.
 */
export const MARKER_BITS: readonly (readonly string[])[] = [
  ['111111', '101001', '110101', '111001', '111011', '111111'],
  ['111111', '111111', '100001', '101101', '101011', '111111'],
  ['111111', '111001', '111001', '111011', '100101', '111111'],
  ['111111', '101101', '101101', '110111', '110011', '111111'],
]
