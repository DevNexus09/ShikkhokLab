import { Sparkles } from 'lucide-react'
import { Waveform } from './ControlBar'

/** Covers the screen while the coach is marking. In the offline demo the marks are pre-written. */
export function CoachReviewing() {
  return (
    <div
      role="status"
      className="on-dark fixed inset-0 z-50 flex animate-fade-in flex-col items-center justify-center gap-4 bg-chalk px-6 text-center text-chalk-text"
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-accent-400 text-ink">
        <Sparkles aria-hidden="true" className="size-8 animate-pulse" />
      </span>
      <p className="font-display text-xl font-semibold">Coach is reviewing your lesson…</p>
      <p className="max-w-sm text-sm text-chalk-text/80">
        Checking questions, inclusion, misconceptions cleared, checking for understanding and
        clarity.
      </p>
      <Waveform className="text-accent-300" />
    </div>
  )
}
