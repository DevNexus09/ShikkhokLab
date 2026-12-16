import { Clock, TrendingDown, TrendingUp } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getPracticeProgress } from '@/services/api'

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const monthName = (ym: string) =>
  new Date(`${ym}-01`).toLocaleDateString('en-GB', { month: 'long' })

export function ProgressCard({ className }: { className?: string }) {
  const { data } = useAsync(getPracticeProgress, 'practice-progress')

  if (!data) return <Skeleton className={`h-96 w-full ${className ?? ''}`} />
  if (data.trend.length === 0)
    return (
      <Card className={className}>
        <CardHeader title="Your progress" />
        <p className="p-4 text-muted-600 sm:p-5">
          Your coach scores will appear here after your first practice session.
        </p>
      </Card>
    )
  const first = data.trend[0].overall
  const last = data.trend.at(-1)?.overall ?? first
  const best = data.rubric[0]
  const weakest = data.rubric.at(-1)

  return (
    <Card className={className}>
      <CardHeader
        title="Your progress"
        description={`Coach score ${first.toFixed(1)} → ${last.toFixed(1)} over ${data.trend.length} sessions`}
      />
      <div className="space-y-5 p-4 sm:p-5">
        <figure>
          <div
            className="h-44"
            role="img"
            aria-label={`Coach score by session: ${data.trend.map((t) => t.overall.toFixed(1)).join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trend} margin={{ top: 8, right: 8, bottom: 0, left: -24 }}>
                <CartesianGrid stroke="var(--color-line)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tick={{ fontSize: 12 }}
                  stroke="var(--color-muted-600)"
                />
                <YAxis
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fontSize: 12 }}
                  stroke="var(--color-muted-600)"
                />
                <Tooltip
                  labelFormatter={(d) => shortDate(String(d))}
                  formatter={(v) => [Number(v).toFixed(1), 'Coach score']}
                />
                <Line
                  type="monotone"
                  dataKey="overall"
                  stroke="var(--color-primary-600)"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: 'var(--color-primary-600)' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </figure>

        <dl className="grid gap-3">
          <div className="relative rounded-lg bg-muted-50 p-3 pl-11">
            <dt className="text-sm text-muted-600">
              <Clock
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-primary-700"
              />
              Practice in {monthName(data.month)}
            </dt>
            <dd className="font-semibold">
              {Math.floor(data.minutesThisMonth / 60)}h {data.minutesThisMonth % 60}m
            </dd>
          </div>
          {best && (
            <div className="relative rounded-lg bg-success-50 p-3 pl-11">
              <dt className="text-sm text-muted-600">
                <TrendingUp
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-success-700"
                />
                Strongest area
              </dt>
              <dd className="font-semibold">
                {best.label}{' '}
                <span className="font-normal text-muted-600">· {best.average.toFixed(1)} avg</span>
              </dd>
            </div>
          )}
          {weakest && weakest !== best && (
            <div className="relative rounded-lg bg-warning-50 p-3 pl-11">
              <dt className="text-sm text-muted-600">
                <TrendingDown
                  aria-hidden="true"
                  className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-warning-700"
                />
                Work on next
              </dt>
              <dd className="font-semibold">
                {weakest.label}{' '}
                <span className="font-normal text-muted-600">
                  · {weakest.average.toFixed(1)} avg
                </span>
              </dd>
            </div>
          )}
        </dl>
      </div>
    </Card>
  )
}
