import { Check, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { cn } from '@/lib/cn'
import { PROCESSING_STAGES, type ProcessingProgress } from '@/services/api'

type PipelineProps = {
  total: number
  stages?: string[]
  /** Does the reading and returns where to go once done. Keep it stable between renders. */
  run: (onProgress: (progress: ProcessingProgress) => void) => Promise<string>
  onError?: (error: Error) => void
}

/** Progress of reading sheets. Each stage owns an equal slice of the overall progress. */
export function ProcessingPipeline({
  total,
  stages = PROCESSING_STAGES,
  run,
  onError,
}: PipelineProps) {
  const navigate = useNavigate()
  const [percent, setPercent] = useState(0)
  const share = 100 / stages.length

  useEffect(() => {
    let cancelled = false
    run((p) => !cancelled && setPercent(p.percent)).then(
      (path) => !cancelled && navigate(path, { replace: true }),
      (e: unknown) => !cancelled && onError?.(e instanceof Error ? e : new Error(String(e))),
    )
    return () => {
      cancelled = true
    }
  }, [run, navigate, onError])

  return (
    <div className="space-y-5">
      <p className="sr-only" aria-live="polite">
        {percent < 100 ? `Reading sheets, ${percent}% done` : 'All sheets read. Opening results.'}
      </p>
      <ol className="space-y-3">
        {stages.map((stage, i) => {
          const stagePct = Math.min(100, Math.max(0, (percent - i * share) * (100 / share)))
          const done = stagePct === 100
          const active = stagePct > 0 && !done
          return (
            <li
              key={stage}
              className={cn(
                'flex gap-3 rounded-xl border p-4 transition-colors',
                active ? 'border-primary-300 bg-primary-50' : 'border-line bg-white',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  done ? 'bg-primary-600 text-white' : 'bg-muted-100 text-muted-700',
                  active && 'bg-white text-primary-700 ring-2 ring-primary-600',
                )}
              >
                {done ? (
                  <Check className="size-4" />
                ) : active ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  i + 1
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className={cn('font-semibold', !done && !active && 'text-muted-600')}>
                    {stage}
                  </p>
                  <p className="text-sm text-muted-700 tabular-nums">
                    {Math.round((stagePct / 100) * total)} / {total} sheets
                  </p>
                </div>
                <ProgressBar
                  value={stagePct}
                  label={stage}
                  hideLabel
                  size="sm"
                  tone={done ? 'success' : 'primary'}
                />
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
