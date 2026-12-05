import { Lightbulb, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { cn } from '@/lib/cn'
import type { CoachScore } from '@/types'
import { scoreBarTone } from './scoreTone'

type ScoreSummaryProps = { score: CoachScore; previous?: number }

function Tip({
  icon,
  title,
  tone,
  children,
}: {
  icon: ReactNode
  title: string
  tone: string
  children: ReactNode
}) {
  return (
    <div className={cn('flex h-full flex-col rounded-lg border p-4', tone)}>
      <h3 className="flex items-center gap-2 text-sm font-semibold [&_svg]:size-4">
        {icon}
        {title}
      </h3>
      <p className="mt-2 leading-relaxed text-ink">{children}</p>
    </div>
  )
}

/** Headline score with the change since last time, then the one strength and one next step. */
export function ScoreSummary({ score, previous }: ScoreSummaryProps) {
  const delta = previous === undefined ? undefined : +(score.overall - previous).toFixed(1)
  return (
    <Card className="grid gap-4 p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-[15rem_minmax(0,1fr)_minmax(0,1fr)] lg:gap-5">
      <div className="flex flex-col justify-center md:col-span-2 lg:col-span-1 lg:border-r lg:border-line lg:pr-5">
        <h2 className="text-sm font-semibold text-muted-700">Coach score</h2>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="font-display text-5xl leading-none font-bold text-ink tabular-nums">
            {score.overall.toFixed(1)}
            <span className="text-2xl font-semibold text-muted-600"> / 5</span>
          </p>
          {delta !== undefined && (
            <Badge
              tone={delta > 0 ? 'success' : delta < 0 ? 'warning' : 'neutral'}
              icon={delta < 0 ? <TrendingDown /> : <TrendingUp />}
            >
              {delta === 0
                ? 'Same as last time'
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
          className="mt-4"
        />
      </div>
      <Tip
        icon={<Sparkles aria-hidden="true" />}
        title="What worked"
        tone="border-success-100 bg-success-50 text-success-700"
      >
        {score.strength}
      </Tip>
      <Tip
        icon={<Lightbulb aria-hidden="true" />}
        title="Try next time"
        tone="border-accent-200 bg-accent-50 text-accent-900"
      >
        {score.nextStep}
      </Tip>
    </Card>
  )
}
