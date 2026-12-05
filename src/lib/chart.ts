import { useSyncExternalStore } from 'react'

/** Colour-blind-safe categorical order (validated: CVD ΔE ≥ 9 for adjacent pairs). Never cycle. */
export const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4'] as const

/** One-hue sequential ramp, light to dark, for heatmaps. */
export const BLUE_RAMP = ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95']

/** Ramp step for a value within [min, max]; the two darkest steps need white text (AA). */
export function rampStep(value: number, min: number, max: number) {
  const i = Math.min(
    BLUE_RAMP.length - 1,
    Math.floor(((value - min) / Math.max(1, max - min)) * BLUE_RAMP.length),
  )
  return { fill: BLUE_RAMP[i], dark: i >= 4 }
}

export const AXIS = { fontSize: 12, fill: 'var(--color-muted-600)' }

const query = '(max-width: 639px)'
const subscribe = (cb: () => void) => {
  const mql = window.matchMedia(query)
  mql.addEventListener('change', cb)
  return () => mql.removeEventListener('change', cb)
}

/** True below the sm breakpoint: charts show fewer ticks there. */
export function useNarrow(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
}

export const formatWeek = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export const formatMonth = (yyyyMm: string) =>
  new Date(`${yyyyMm}-01`).toLocaleDateString('en-GB', { month: 'short' })

/** Shared Recharts tooltip look; item text stays ink, not the series colour. */
export const TOOLTIP = {
  contentStyle: {
    borderRadius: 8,
    border: '1px solid var(--color-line)',
    fontSize: 12,
    boxShadow: '0 4px 12px rgb(0 0 0 / 0.08)',
  },
  itemStyle: { color: 'var(--color-ink)', padding: 0 },
  labelStyle: { color: 'var(--color-muted-700)', fontWeight: 600, marginBottom: 2 },
}
