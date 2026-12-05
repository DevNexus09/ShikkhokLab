import { ClipboardCheck, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { CreateReCheckModal } from '@/features/prove/CreateReCheckModal'
import { ReCheckList } from '@/features/prove/ReCheckList'
import { useAsync } from '@/lib/useAsync'
import { getReChecks } from '@/services/mockApi'

type ModalState = { key: number; testId?: string; step?: number }

export function ProveListPage() {
  const { data: rows, error, reload } = useAsync(getReChecks, 'rechecks')
  const [modal, setModal] = useState<ModalState>()

  // A fresh key per open resets the flow's internal state.
  const openModal = (testId?: string, step?: number) => setModal({ key: Date.now(), testId, step })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prove: re-checks"
        subtitle="A 5-question re-check after you reteach shows who cleared each misconception."
        actions={
          <Button iconLeft={<Plus />} onClick={() => openModal()}>
            Create a re-check
          </Button>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : rows?.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck />}
          title="No re-checks yet"
          description="After you reteach, create a 5-question re-check to see who cleared each misconception."
        />
      ) : rows ? (
        <ReCheckList
          rows={rows}
          onContinue={({ recheck }) =>
            openModal(recheck.testId, recheck.status === 'printed' ? 3 : 1)
          }
        />
      ) : (
        <div className="space-y-3" aria-busy="true" aria-label="Loading re-checks">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      )}

      {modal && (
        <CreateReCheckModal
          key={modal.key}
          open
          onClose={() => setModal(undefined)}
          initialTestId={modal.testId}
          initialStep={modal.step}
        />
      )}
    </div>
  )
}
