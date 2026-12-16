import type { SpendRow } from '@/types'

/** Adds up the rows that share a label, the most expensive first. */
export function totalBy(rows: SpendRow[], label: (row: SpendRow) => string): [string, number][] {
  const totals = new Map<string, number>()
  for (const row of rows) totals.set(label(row), (totals.get(label(row)) ?? 0) + row.usd)
  return [...totals].sort((a, b) => b[1] - a[1])
}
