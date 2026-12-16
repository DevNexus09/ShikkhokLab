import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Line, LineChart } from 'recharts'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getSessions } from '@/services/api'

const scoreTone = (score: number): BadgeTone =>
  score >= 4 ? 'success' : score >= 3 ? 'info' : 'warning'

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export function ScoreSparkline({ scores }: { scores: number[] }) {
  return (
    <LineChart width={96} height={36} data={scores.map((v) => ({ v }))}>
      <Line
        type="monotone"
        dataKey="v"
        stroke="var(--color-success-600)"
        strokeWidth={2}
        dot={false}
        isAnimationActive={false}
      />
    </LineChart>
  )
}

export function RecentPractice({ className }: { className?: string }) {
  const { data } = useAsync(getSessions, 'sessions')
  const trend = data ? data.map((s) => s.overall).reverse() : []

  return (
    <Card className={className}>
      <CardHeader
        title="Recent practice"
        description={
          data && trend.length > 1
            ? `Coach score ${trend[0].toFixed(1)} → ${trend[trend.length - 1].toFixed(1)}`
            : 'Coach scores out of 5'
        }
        action={
          trend.length > 1 && (
            <div role="img" aria-label={`Score trend: ${trend.join(', ')}`}>
              <ScoreSparkline scores={trend} />
            </div>
          )
        }
      />
      {data?.length === 0 && (
        <p className="px-4 py-6 text-muted-600 sm:px-5">
          No practice yet. Your sessions and coach scores will appear here.
        </p>
      )}
      <ul className="divide-y divide-line">
        {data
          ? data.slice(0, 3).map((s) => (
              <li key={s.id}>
                <Link
                  to={`/app/practise/feedback/${s.id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted-50 sm:px-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.title}</span>
                    <span className="block text-sm text-muted-600">
                      {fmtDate(s.date)} · {Math.round(s.durationSec / 60)} min · {s.mode}
                    </span>
                  </span>
                  <Badge tone={scoreTone(s.overall)}>
                    <span className="sr-only">Coach score </span>
                    {s.overall.toFixed(1)}
                  </Badge>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-500" />
                </Link>
              </li>
            ))
          : [0, 1, 2].map((i) => (
              <li key={i} className="px-4 py-3 sm:px-5">
                <Skeleton className="h-10 w-full" />
              </li>
            ))}
      </ul>
    </Card>
  )
}
