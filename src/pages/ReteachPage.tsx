import { AlertTriangle } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { MakePack } from '@/features/reteach/MakePack'
import { Pack } from '@/features/reteach/Pack'
import { useAsync } from '@/lib/useAsync'
import { getPackStatus, getReteachPack } from '@/services/api'

export function ReteachPage() {
  const { testId = '' } = useParams()
  const { data, error, reload } = useAsync(() => getPackStatus(testId), `pack-status:${testId}`)

  if (error)
    return (
      <EmptyState
        icon={<AlertTriangle />}
        title="We could not open this reteach pack"
        description={error.message}
        action={<ButtonLink to="/app/check">Back to Check</ButtonLink>}
      />
    )
  if (!data) return <LoadingPack />
  if (data.status !== 'ready')
    return <MakePack key={testId} testId={testId} status={data.status} onReady={reload} />
  return <ReadyPack key={testId} testId={testId} />
}

function ReadyPack({ testId }: { testId: string }) {
  const { data, error, reload } = useAsync(() => getReteachPack(testId), `reteach:${testId}`)
  if (error) return <ErrorState error={error} onRetry={reload} />
  return data ? <Pack pack={data} /> : <LoadingPack />
}

function LoadingPack() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading reteach pack">
      <Skeleton className="h-16 w-2/3" />
      <Skeleton className="h-11 w-full max-w-md" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-56" />
        ))}
      </div>
    </div>
  )
}
