import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/cn'
import { useAsync } from '@/lib/useAsync'
import { getReCheck } from '@/services/api'

type RecheckChartProps = { testId: string; subject: string; className?: string }

export function RecheckChart({ testId, subject, className }: RecheckChartProps) {
  const { data } = useAsync(() => getReCheck(testId), `recheck:${testId}`)
  const rows = data?.results.map((r) => ({
    id: r.misconceptionId,
    Before: r.before,
    After: r.after,
  }))

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader
        title="Re-check results"
        description={`${subject}, students holding each misconception`}
        action={
          <Link
            to={`/app/prove/${testId}`}
            className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-primary-700 underline-offset-2 hover:underline"
          >
            Details
          </Link>
        }
      />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {rows ? (
          <figure className="flex flex-1 flex-col">
            <div className="min-h-56 flex-1" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  accessibilityLayer={false}
                  data={rows}
                  margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--color-line)" />
                  <XAxis dataKey="id" tick={{ fontSize: 12 }} tickLine={false} />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Before" fill="var(--color-danger-500)" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="After" fill="var(--color-primary-600)" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <figcaption className="sr-only">
              {rows.map((r) => `${r.id}: ${r.Before} before, ${r.After} after.`).join(' ')}
            </figcaption>
          </figure>
        ) : (
          <Skeleton className="h-56 w-full" />
        )}
      </div>
    </Card>
  )
}
