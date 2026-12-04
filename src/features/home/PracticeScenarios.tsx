import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getBank } from '@/services/mockApi'
import { MisconceptionCard } from './MisconceptionCard'

export function PracticeScenarios({ className }: { className?: string }) {
  const { data } = useAsync(getBank, 'bank')
  const top = data ? [...data].sort((a, b) => b.prevalence - a.prevalence).slice(0, 3) : undefined

  return (
    <Card className={className}>
      <CardHeader
        title="Practise before your first class"
        description="The misconceptions Class 7 teachers meet most often, from the shared bank"
      />
      <ul className="grid gap-3 p-4 sm:p-5 md:grid-cols-3">
        {top
          ? top.map((m) => (
              <MisconceptionCard
                key={m.id}
                misconception={m}
                countLabel={`${m.prevalence}%`}
                value={m.prevalence}
                max={100}
                barLabel={`Seen in ${m.prevalence}% of Class 7 sections`}
              />
            ))
          : [0, 1, 2].map((i) => (
              <li key={i}>
                <Skeleton className="h-52 w-full" />
              </li>
            ))}
      </ul>
      <p className="px-4 pb-4 text-sm text-muted-600 sm:px-5">
        Percent = share of Class 7 sections in the bank where it was seen.
      </p>
    </Card>
  )
}
