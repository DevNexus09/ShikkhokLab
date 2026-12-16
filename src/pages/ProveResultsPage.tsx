import { AlertTriangle, Lock } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { BeforeAfterChart } from '@/features/prove/BeforeAfterChart'
import { formatDate } from '@/features/prove/format'
import { MovementList } from '@/features/prove/MovementList'
import { ProveHero } from '@/features/prove/ProveHero'
import { StillStruggling } from '@/features/prove/StillStruggling'
import { useAsync } from '@/lib/useAsync'
import { getProveResults } from '@/services/api'

export function ProveResultsPage() {
  const { testId = '' } = useParams()
  const { data, error } = useAsync(() => getProveResults(testId), `prove:${testId}`)

  if (error)
    return (
      <EmptyState
        icon={<AlertTriangle />}
        title="No re-check results yet"
        description="Print the re-check and upload the answer sheets to see before and after."
        action={<ButtonLink to="/app/prove">Back to re-checks</ButtonLink>}
      />
    )

  if (!data)
    return (
      <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading results">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    )

  const { recheck, test, misconceptions, movements } = data
  // The headline is the misconception most students held before.
  const top = recheck.results.reduce((a, b) => (b.before > a.before ? b : a))
  const topMisconception = misconceptions.find((m) => m.id === top.misconceptionId)!
  const struggling = movements
    .filter((m) => m.misconceptionId === top.misconceptionId && m.status === 'still')
    .map((m) => m.student)

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${test.sectionName} · ${test.title.replace('diagnostic', 're-check')}`}
        subtitle={
          <>
            Re-checked {formatDate(recheck.date)} · {recheck.studentsChecked} students · class
            average {recheck.averageScoreBefore}% → {recheck.averageScoreAfter}%.{' '}
            <Link
              to={`/app/check/${test.id}`}
              className="font-medium text-primary-700 underline underline-offset-2"
            >
              Original test ({formatDate(test.date)})
            </Link>
            {recheck.sheetsId && (
              <>
                {' · '}
                <Link
                  to={`/app/check/${recheck.sheetsId}`}
                  className="font-medium text-primary-700 underline underline-offset-2"
                >
                  Re-check answers
                </Link>
              </>
            )}
          </>
        }
      />

      <ProveHero result={top} misconception={topMisconception} />

      <div className="grid gap-6 lg:grid-cols-2">
        <BeforeAfterChart results={recheck.results} />
        <StillStruggling misconception={topMisconception} students={struggling} testId={test.id} />
      </div>

      <MovementList movements={movements} />

      <p className="flex items-start gap-2 rounded-lg border border-line bg-muted-50 px-4 py-3 text-sm text-muted-700">
        <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          <strong className="text-ink">Shared with principal.</strong> Only class-level figures
          (counts per misconception and the class average) are visible to the principal. Student
          names and individual answers stay with you.
        </span>
      </p>
    </div>
  )
}
