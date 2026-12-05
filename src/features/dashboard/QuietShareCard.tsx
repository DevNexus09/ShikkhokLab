import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import type { TeacherDashboard } from '@/types'

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)

export function QuietShareCard({ data }: { data?: TeacherDashboard['quietShare'] }) {
  const latest = data?.at(-1)
  const first = data?.[0]
  const share = latest ? pct(latest.toQuiet, latest.questions) : 0
  return (
    <Card>
      <CardHeader
        title="Share of questions to quiet students"
        description="Your questions that named Mitu, the quiet student, in your latest session"
      />
      <div className="space-y-3 p-4 sm:p-5">
        {latest && first ? (
          <>
            <p className="font-display text-4xl font-bold tabular-nums">{share}%</p>
            <ProgressBar
              value={share}
              label="Questions to quiet students"
              hideLabel
              tone="primary"
            />
            <p className="text-sm text-muted-700">
              {latest.toQuiet} of {latest.questions} questions in {latest.session}. In{' '}
              {first.session} it was {pct(first.toQuiet, first.questions)}%.
            </p>
          </>
        ) : (
          <Skeleton className="h-28 w-full" />
        )}
      </div>
    </Card>
  )
}
