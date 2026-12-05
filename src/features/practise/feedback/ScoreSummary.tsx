import { Lightbulb, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import type { CoachScore } from '@/types'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { scoreBarTone } from './scoreTone'

type ScoreSummaryProps = { score: CoachScore; previous?: number }

export function ScoreSummary({ score, previous }: ScoreSummaryProps) {
  const delta = previous === undefined ? undefined : +(score.overall - previous).toFixed(1)
  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-muted-700">Coach score</h2>
          <p className="font-display text-5xl font-bold text-ink tabular-nums">
            {score.overall.toFixed(1)}
            <span className="text-2xl font-semibold text-muted-600"> / 5</span>
          </p>
        </div>
        {delta !== undefined && (
          <Badge
            tone={delta > 0 ? 'success' : delta < 0 ? 'warning' : 'neutral'}
            icon={delta < 0 ? <TrendingDown /> : <TrendingUp />}
          >
            {delta === 0
              ? 'Same as last session'
              : `${delta > 0 ? '+' : ''}${delta} since last session`}
          </Badge>
        )}
      </div>
      <ProgressBar
        value={score.overall}
        max={5}
        label={`Coach score: ${score.overall.toFixed(1)} out of 5`}
        hideLabel
        tone={scoreBarTone(score.overall)}
      />
      <div className="rounded-lg border border-success-100 bg-success-50 p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-success-700">
          <Sparkles aria-hidden="true" className="size-4" /> What worked
        </h3>
        <p className="mt-1 text-ink">{score.strength}</p>
      </div>
      <div className="rounded-lg border border-accent-200 bg-accent-50 p-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-accent-900">
          <Lightbulb aria-hidden="true" className="size-4" /> Try next time
        </h3>
        <p className="mt-1 text-ink">{score.nextStep}</p>
      </div>
    </Card>
  )
}
