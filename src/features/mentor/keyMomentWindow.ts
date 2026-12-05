import type { KeyMoment, TranscriptTurn } from '@/types'

/**
 * The turns around each key moment (`context` turns either side), in transcript order,
 * plus the ids of turns that follow a skipped stretch.
 */
export function keyMomentWindow(turns: TranscriptTurn[], moments: KeyMoment[], context = 1) {
  const keep = new Set<number>()
  for (const m of moments) {
    const i = turns.findIndex((t) => t.id === m.turnId)
    if (i < 0) continue
    for (let j = Math.max(0, i - context); j <= Math.min(turns.length - 1, i + context); j++)
      keep.add(j)
  }
  const indexes = [...keep].sort((a, b) => a - b)
  const gapsBefore = new Set(
    indexes.filter((i, n) => (n === 0 ? i > 0 : i !== indexes[n - 1] + 1)).map((i) => turns[i].id),
  )
  return { turns: indexes.map((i) => turns[i]), gapsBefore }
}
