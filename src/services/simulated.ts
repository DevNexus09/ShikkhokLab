/**
 * Behaviour simulated in the browser for the offline demo: sheet-reading progress and the live
 * classroom run.
 */
import type { LiveRun, PracticeSession } from '@/types'

export interface ProcessingProgress {
  percent: number
  stage: string
  processed: number
  total: number
}

export const PROCESSING_STAGES = [
  'Aligning pages (corner markers)',
  'Reading handwriting (2 reads per answer)',
  'Checking equivalent answers (2/4 = 1/2)',
  'Matching misconceptions',
]

const PROGRESS_STEPS = 20
const PROGRESS_TICK_MS = 200

/** Reports fake progress for about 4 seconds. Nothing leaves the browser. */
export function runSheetProgress(
  total: number,
  onProgress: (progress: ProcessingProgress) => void,
): Promise<void> {
  return new Promise((resolve) => {
    let step = 0
    const timer = setInterval(() => {
      step += 1
      const percent = Math.round((step / PROGRESS_STEPS) * 100)
      onProgress({
        percent,
        stage:
          PROCESSING_STAGES[
            Math.min(
              PROCESSING_STAGES.length - 1,
              Math.floor((step - 1) / (PROGRESS_STEPS / PROCESSING_STAGES.length)),
            )
          ],
        processed: Math.round((percent / 100) * total),
        total,
      })
      if (step === PROGRESS_STEPS) {
        clearInterval(timer)
        resolve()
      }
    }, PROGRESS_TICK_MS)
  })
}

/** Session id the live simulator hands to the feedback screen. */
export const LIVE_SESSION_ID = 's-new'

// shortcut: in-memory only, a page refresh on /feedback/s-new falls back to the latest session.
let liveRun: LiveRun | undefined

/** Stores the run so the feedback screen can replay it. Nothing leaves the browser. */
export function saveLiveRun(run: LiveRun): void {
  liveRun = run
}

/** The live run, scored with the most recent session's coach feedback. */
export function liveSessionFrom(latest: PracticeSession): PracticeSession {
  const fresh = {
    id: LIVE_SESSION_ID,
    date: new Date().toISOString().slice(0, 10),
    mentorStatus: 'not-shared' as const,
    mentorComments: [],
    mentorScore: undefined,
  }
  if (!liveRun) return { ...latest, ...fresh }
  const turnIds = new Set(liveRun.transcript.map((t) => t.id))
  return {
    ...latest,
    ...liveRun,
    ...fresh,
    keyMoments: latest.keyMoments.filter((k) => turnIds.has(k.turnId)),
  }
}
