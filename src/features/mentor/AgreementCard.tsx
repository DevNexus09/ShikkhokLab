import { CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getMentorAgreement } from '@/services/api'

export function AgreementCard({ className }: { className?: string }) {
  const { data } = useAsync(getMentorAgreement, 'mentor-agreement')

  return (
    <Card className={className}>
      <CardHeader title="Your agreement with the AI coach" />
      <div className="space-y-3 p-4 pt-0 sm:p-5 sm:pt-0">
        {!data ? (
          <Skeleton className="h-44" />
        ) : (
          <>
            <p>
              <span className="font-display text-4xl font-bold text-primary-700 tabular-nums">
                {data.percent}%
              </span>{' '}
              <span className="text-muted-700">across {data.reviews} reviews</span>
            </p>
            <figure>
              <div className="h-24" aria-hidden="true">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    accessibilityLayer={false}
                    data={data.trend}
                    margin={{ top: 4, right: 8, left: -28, bottom: 0 }}
                  >
                    <CartesianGrid vertical={false} stroke="var(--color-line)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} />
                    <YAxis
                      domain={[50, 100]}
                      ticks={[50, 75, 100]}
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Line
                      dataKey="percent"
                      stroke="var(--color-primary-600)"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <figcaption className="sr-only">
                Agreement by month: {data.trend.map((p) => `${p.month} ${p.percent}%`).join(', ')}.
              </figcaption>
            </figure>
          </>
        )}
        <p className="text-sm text-muted-600">
          Where your score differs from the coach's, we use yours to tune the coach, so it scores
          more like an experienced teacher.
        </p>
      </div>
    </Card>
  )
}
