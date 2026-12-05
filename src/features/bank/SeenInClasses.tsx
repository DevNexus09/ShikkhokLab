import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getBankSightings } from '@/services/mockApi'

export function SeenInClasses({ id }: { id: string }) {
  const { data } = useAsync(() => getBankSightings(id), `sightings:${id}`)

  return (
    <Card>
      <CardHeader title="Seen in your classes" description="From your Find diagnostics" />
      <div className="p-4 pt-0 sm:p-5 sm:pt-0">
        {!data ? (
          <Skeleton className="h-16" />
        ) : data.length === 0 ? (
          <p className="text-sm text-muted-600">Not found in any of your class tests yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((s) => (
              <li key={s.testId}>
                <Link
                  to={`/app/find/${s.testId}`}
                  className="flex min-h-11 items-center gap-3 py-2 hover:text-primary-700"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{s.sectionName}</span>
                    <span className="block truncate text-sm text-muted-600">{s.title}</span>
                  </span>
                  <span className="font-display text-xl font-bold text-danger-700 tabular-nums">
                    {s.count}
                    <span className="text-sm font-semibold text-muted-600">
                      {' '}
                      / {s.studentCount}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}
