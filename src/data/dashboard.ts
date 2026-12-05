import type { ClassTrendPoint, MoveStat } from '@/types'
import { diagnostics } from './diagnostics'
import { rechecks } from './rechecks'

const pct = (n: number, of: number) => Math.round((n / of) * 100)

function diagnosticRate(testId: string): number {
  const test = diagnostics.find((t) => t.id === testId)!
  return pct(new Set(test.matches.map((m) => m.studentId)).size, test.sheetsUploaded)
}

const rc7A = rechecks.find((r) => r.testId === 't-7a-fractions')!
const after7A = pct(
  new Set(rc7A.results.flatMap((r) => r.stillHoldingStudentIds)).size,
  rc7A.studentsChecked,
)
const d7A = diagnosticRate('t-7a-fractions')
const d7B = diagnosticRate('t-7b-fractions')
const gap = d7A - after7A

const WEEKS = ['2026-10-27', '2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24', '2026-12-01']

// Diagnostic and re-check weeks are measured; the weeks between are exit-slip estimates.
const series: Record<string, [number, ClassTrendPoint['source']][]> = {
  '7A': [
    [d7A + 3, 'exit slips'],
    [d7A + 1, 'exit slips'],
    [d7A, 'diagnostic'],
    [d7A - Math.round(gap * 0.3), 'exit slips'],
    [d7A - Math.round(gap * 0.65), 'exit slips'],
    [after7A, 're-check'],
  ],
  '7B': [
    [d7B + 2, 'exit slips'],
    [d7B + 1, 'exit slips'],
    [d7B, 'diagnostic'],
    [d7B, 'exit slips'],
    [d7B - 2, 'exit slips'],
    [d7B - 3, 'exit slips'],
  ],
}

export const classTrend: ClassTrendPoint[] = Object.entries(series).flatMap(([section, pts]) =>
  pts.map(([rate, source], i) => ({ week: WEEKS[i], section, rate, source })),
)

/** Counted from coach evidence across the four practice sessions. */
export const teachingMoves: MoveStat[] = [
  { id: 'counter', label: 'Let the wrong rule break on a counter-example', tried: 5, worked: 4 },
  { id: 'model', label: 'Show it with a roti or fraction strips', tried: 7, worked: 5 },
  { id: 'by-name', label: 'Ask a quiet student by name', tried: 6, worked: 4 },
  { id: 'why', label: 'Follow a right answer with "why?"', tried: 8, worked: 5 },
  { id: 'rule', label: 'State the rule and repeat it', tried: 6, worked: 1 },
]

/** First-month target for a new teacher. */
export const NEW_TEACHER_TARGET_SESSIONS = 8
