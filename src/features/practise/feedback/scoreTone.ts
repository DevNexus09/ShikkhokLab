/** Badge tone for a 1–5 rubric score. */
export const scoreTone = (s: number): 'success' | 'info' | 'warning' =>
  s >= 4 ? 'success' : s >= 3 ? 'info' : 'warning'

/** ProgressBar has no warning tone; marigold reads as "needs work". */
export const scoreBarTone = (s: number): 'success' | 'info' | 'accent' =>
  s >= 4 ? 'success' : s >= 3 ? 'info' : 'accent'
