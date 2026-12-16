import { ClipboardCheck, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/context/useToast'
import { checkStepPath } from '@/features/check/checkFormat'
import { CreateReCheckModal } from '@/features/prove/CreateReCheckModal'
import { ReCheckList } from '@/features/prove/ReCheckList'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { createReCheck, getReChecks } from '@/services/api'
import type { ReCheckRow } from '@/types'

/** `?test=...` opens the form for that test, unless it has a re-check already. */
export function ProveListPage() {
  const { data: rows, error, reload } = useAsync(getReChecks, 'rechecks')
  const navigate = useNavigate()
  const { toast } = useToast()
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const [opening, setOpening] = useState<string>()
  const asked = params.get('test') ?? undefined
  const askedIsNew = asked !== undefined && rows?.every((r) => r.recheck.testId !== asked)

  async function open({ recheck }: ReCheckRow) {
    setOpening(recheck.id)
    try {
      const { sheetsId } = await createReCheck(recheck.testId) // finds the one there is
      if (sheetsId)
        navigate(checkStepPath(sheetsId, recheck.status === 'printed' ? 'upload' : 'print'))
    } catch (e) {
      toast({ title: 'Could not open this re-check', description: messageOf(e), tone: 'error' })
    }
    setOpening(undefined)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prove: re-checks"
        subtitle="A 5-question re-check after you reteach shows who cleared each misconception."
        actions={
          <Button iconLeft={<Plus />} onClick={() => setCreating(true)}>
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
        <ReCheckList rows={rows} opening={opening} onContinue={(row) => void open(row)} />
      ) : (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading re-checks">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      )}

      {(creating || askedIsNew) && (
        <CreateReCheckModal
          open
          onClose={() => {
            setCreating(false)
            setParams({}, { replace: true })
          }}
          initialTestId={asked}
        />
      )}
    </div>
  )
}
