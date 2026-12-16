import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getCheckResults } from '@/services/api'
import { MisconceptionCard } from './MisconceptionCard'

type TopMisconceptionsProps = {
  testId: string
  className?: string
}

export function TopMisconceptions({ testId, className }: TopMisconceptionsProps) {
  const { data } = useAsync(() => getCheckResults(testId), `check:${testId}`)
  const total = data?.section.students.length ?? 0

  return (
    <Card className={className}>
      <CardHeader
        title="Top misconceptions in your classes"
        description={data ? `${data.section.name} · ${data.test.title}` : 'Loading…'}
      />
      <ul className="grid gap-3 p-4 sm:p-5 md:grid-cols-3">
        {data
          ? data.summary
              .slice(0, 3)
              .map((row) => (
                <MisconceptionCard
                  key={row.misconception.id}
                  misconception={row.misconception}
                  countLabel={`${row.count} of ${total}`}
                  value={row.count}
                  max={total}
                  barLabel={`${row.count} of ${total} students hold this`}
                  reteachTo={`/app/reteach/${testId}`}
                />
              ))
          : [0, 1, 2].map((i) => (
              <li key={i}>
                <Skeleton className="h-52 w-full" />
              </li>
            ))}
      </ul>
    </Card>
  )
}
