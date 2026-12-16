import { cn } from '@/lib/cn'
import { MARKER_BITS, SHEET_LAYOUT as LAYOUT } from '@/lib/sheetLayout'
import type { DiagnosticQuestion, PrintedSheet } from '@/types'
import { MathText } from './MathText'

type SheetProps = {
  school: string
  title: string
  sectionName: string
  questions: DiagnosticQuestion[]
  /** Whose copy this is. Without it the sheet has no code, and the teacher names each photo. */
  student?: PrintedSheet
  className?: string
}

const place = (x: number, y: number, w: number, h: number) => ({
  left: `${x}cqw`,
  top: `${y}cqw`,
  width: `${w}cqw`,
  height: `${h}cqw`,
})

/** A grid of black squares: a corner marker or a QR code. */
function Squares({
  rows,
  x,
  y,
  size,
}: {
  rows: readonly string[]
  x: number
  y: number
  size: number
}) {
  const path = rows.flatMap((row, r) =>
    [...row].flatMap((cell, c) => (cell === '1' ? [`M${c} ${r}h1v1h-1z`] : [])),
  )
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      shapeRendering="crispEdges"
      className="absolute"
      style={place(x, y, size, size)}
    >
      <path d={path.join('')} fill="black" />
    </svg>
  )
}

/**
 * A4 answer sheet. Positions come from SHEET_LAYOUT, which the code that reads the photos shares.
 * Sizes are in container-width units (cqw), so the same markup scales to any preview width and
 * prints at exactly 210 × 297 mm.
 */
export function DiagnosticSheet({
  school,
  title,
  sectionName,
  questions,
  student,
  className,
}: SheetProps) {
  const { qr, box, markers } = LAYOUT
  const left = qr.x + qr.size + 2
  const right = box.x + box.w
  return (
    <div
      className={cn(
        'sheet-paper @container relative mx-auto aspect-[210/297] w-full max-w-[794px] bg-white text-black',
        className,
      )}
    >
      {markers.at.map(([x, y], i) => (
        <Squares key={i} rows={MARKER_BITS[i]} x={x} y={y} size={markers.size} />
      ))}
      {student && student.qr.length > 0 && (
        <Squares rows={student.qr} x={qr.x} y={qr.y} size={qr.size} />
      )}

      <header className="absolute inset-x-[13cqw] top-[4.5cqw] text-center leading-snug">
        <p className="truncate font-display text-[2.6cqw] font-bold">{school}</p>
        <p className="text-[1.9cqw]">
          {title} · {sectionName}
        </p>
      </header>

      <div
        className="absolute flex items-end gap-[2cqw] border-2 border-black p-[1.6cqw] text-[1.8cqw]"
        style={place(left, qr.y + 4, right - left, 9)}
      >
        <span className="flex min-w-0 flex-1 items-end gap-[1cqw]">
          Name / নাম
          <span className="min-w-0 flex-1 truncate border-b border-black font-semibold">
            {/* Until names are imported, a student is called "Roll 7": leave the line to write on. */}
            {student?.name === `Roll ${student?.roll}` ? null : student?.name}
          </span>
        </span>
        <span className="flex items-center gap-[1cqw]">
          Roll / রোল
          <span className="flex h-[5cqw] w-[11cqw] items-center justify-center border-2 border-black text-[2.6cqw] font-bold">
            {student?.roll}
          </span>
        </span>
      </div>

      <ol>
        {questions.map((q, i) => {
          const y = box.y + i * box.pitch
          return (
            <li key={q.number} className="text-[1.75cqw] leading-tight">
              <span
                className="absolute flex items-center gap-[1cqw]"
                style={place(qr.x, y, box.x - qr.x - 2, box.h)}
              >
                <span className="w-[3cqw] shrink-0 font-bold">{q.number}.</span>
                <span className="min-w-0 flex-1">
                  <span className="block">
                    <MathText text={q.prompt} />
                  </span>
                  <span lang="bn" className="mt-[0.3cqw] block text-[1.5cqw] text-muted-700">
                    {q.promptBn}
                  </span>
                </span>
              </span>
              <span
                aria-hidden="true"
                className="absolute border-2 border-black"
                style={place(box.x, y, box.w, box.h)}
              />
            </li>
          )
        })}
      </ol>
    </div>
  )
}
