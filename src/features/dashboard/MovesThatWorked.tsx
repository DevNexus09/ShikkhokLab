import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import type { MoveStat } from '@/types'

export function MovesThatWorked({ moves }: { moves?: MoveStat[] }) {
  return (
    <Card>
      <CardHeader
        title="Moves that worked"
        description="How often a move helped a student towards clearing, across your practice"
      />
      <ol className="divide-y divide-line">
        {moves
          ? moves.map((m, i) => {
              const rate = Math.round((m.worked / m.tried) * 100)
              return (
                <li key={m.id} className="flex gap-3 px-4 py-3 sm:px-5">
                  <span className="w-5 shrink-0 font-display font-bold text-muted-600 tabular-nums">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-medium">{m.label}</p>
                      <p className="shrink-0 font-semibold tabular-nums">{rate}%</p>
                    </div>
                    <ProgressBar
                      value={rate}
                      label={`${m.label}: worked ${m.worked} of ${m.tried} times`}
                      hideLabel
                      size="sm"
                      tone={rate >= 50 ? 'primary' : 'accent'}
                    />
                    <p className="text-xs text-muted-600">
                      Worked {m.worked} of {m.tried} times
                    </p>
                  </div>
                </li>
              )
            })
          : [0, 1, 2, 3].map((i) => (
              <li key={i} className="px-4 py-3 sm:px-5">
                <Skeleton className="h-12 w-full" />
              </li>
            ))}
      </ol>
    </Card>
  )
}
