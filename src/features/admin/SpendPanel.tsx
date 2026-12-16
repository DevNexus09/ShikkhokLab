import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import type { SpendRow } from '@/types'
import { day, usd } from './format'
import { totalBy } from './spend'

const VIEWS: { title: string; label: (row: SpendRow) => string; byDay?: boolean }[] = [
  { title: 'By school', label: (r) => r.school },
  { title: 'By feature', label: (r) => r.feature },
  { title: 'By day', label: (r) => r.day, byDay: true },
]

export function SpendPanel({ rows }: { rows: SpendRow[] }) {
  if (rows.length === 0) return <p className="text-muted-600">Nothing spent in the last 30 days.</p>
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {VIEWS.map(({ title, label, byDay }) => {
        const totals = totalBy(rows, label)
        if (byDay) totals.sort(([a], [b]) => b.localeCompare(a))
        return (
          <Card key={title}>
            <CardHeader title={title} description="AI cost, last 30 days" />
            <CardBody>
              <dl className="space-y-2">
                {totals.map(([name, cost]) => (
                  <div key={name} className="flex justify-between gap-3">
                    <dt className="min-w-0 break-words">{byDay ? day(name) : name}</dt>
                    <dd className="font-medium tabular-nums">{usd(cost)}</dd>
                  </div>
                ))}
              </dl>
            </CardBody>
          </Card>
        )
      })}
    </div>
  )
}
