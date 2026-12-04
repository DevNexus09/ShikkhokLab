import type { Persona, PersonaId } from '@/types'

/**
 * Shares the 5 student seats between the chosen misconceptions in proportion to `weights`
 * (largest-remainder rounding), then gives each persona a seat matching its usual misconception
 * where possible. Returns persona id -> misconception id (absent = no misconception).
 */
export function assignSeats(
  personas: Persona[],
  ids: string[],
  weights: Record<string, number> = {},
): Partial<Record<PersonaId, string>> {
  if (ids.length === 0) return {}
  const seats = personas.length
  const w = ids.map((id) => weights[id] ?? 1)
  const total = w.reduce((a, b) => a + b, 0)
  const exact = w.map((x) => (x / total) * seats)
  const counts = exact.map(Math.floor)
  const byRemainder = exact
    .map((x, i) => [x - Math.floor(x), i] as const)
    .sort((a, b) => b[0] - a[0])
  for (let k = 0; counts.reduce((a, b) => a + b, 0) < seats; k++)
    counts[byRemainder[k % ids.length][1]]++

  const pool = ids.flatMap((id, i) => Array<string>(counts[i]).fill(id))
  const out: Partial<Record<PersonaId, string>> = {}
  const take = (p: Persona, match: boolean) => {
    const at = match ? pool.findIndex((id) => p.defaultMisconceptions.includes(id)) : 0
    if (at >= 0 && pool.length) out[p.id] = pool.splice(at, 1)[0]
  }
  personas.forEach((p) => take(p, true))
  personas.filter((p) => !out[p.id]).forEach((p) => take(p, false))
  return out
}
