import { Clock, GraduationCap } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatCard } from '@/components/ui/StatCard'
import { useAsync } from '@/lib/useAsync'
import { getReadiness } from '@/services/api'
import { ScoreSparkline } from './RecentPractice'

const hours = (min: number) => `${Math.floor(min / 60)}h ${min % 60}m`

export function PracticeHours({ className }: { className?: string }) {
  const { data } = useAsync(getReadiness, 'readiness')
  if (!data) return <Skeleton className={`h-36 w-full ${className ?? ''}`} />
  return (
    <StatCard
      className={className}
      label="Practice this month"
      value={hours(data.practiceMinutesThisMonth)}
      icon={<Clock />}
      caption={`Goal: ${hours(data.practiceMinutesGoal)}`}
    />
  )
}

export function ReadinessCard({ className }: { className?: string }) {
  const { data } = useAsync(getReadiness, 'readiness')
  const latest = data?.scores.at(-1) ?? 0
  const ready = data ? latest >= data.readyAt : false

  return (
    <Card className={className}>
      <CardHeader
        title="Ready for the classroom"
        description={data ? `Reach a coach score of ${data.readyAt.toFixed(1)}` : 'Loading…'}
        action={<GraduationCap aria-hidden="true" className="size-5 text-primary-700" />}
      />
      <div className="space-y-4 p-4 sm:p-5">
        {data ? (
          <>
            <div className="flex items-end justify-between gap-3">
              <p className="font-display text-3xl font-bold tabular-nums">
                {latest.toFixed(1)}
                <span className="text-base font-medium text-muted-600"> / 5</span>
              </p>
              {data.scores.length > 0 && (
                <div role="img" aria-label={`Coach score trend: ${data.scores.join(', ')}`}>
                  <ScoreSparkline scores={data.scores} />
                </div>
              )}
            </div>
            <ProgressBar
              value={Math.min(latest, data.readyAt)}
              max={data.readyAt}
              label="Progress toward ready"
              showValue
              tone={ready ? 'success' : 'accent'}
            />
            {ready ? (
              <Badge tone="success">Ready for the classroom</Badge>
            ) : (
              <p className="text-sm text-muted-600">
                {(data.readyAt - latest).toFixed(1)} points to go. One or two more rehearsals should
                get you there.
              </p>
            )}
          </>
        ) : (
          <Skeleton className="h-36 w-full" />
        )}
      </div>
    </Card>
  )
}
