import { AlertTriangle, BookOpen, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { messageOf } from '@/lib/validate'
import { generateReteachPack } from '@/services/api'
import type { PackStatus } from '@/types'

type MakePackProps = { testId: string; status: PackStatus['status']; onReady: () => void }

/** Shown while a test has no reteach pack: offers to write one, and waits for one being written. */
export function MakePack({ testId, status, onReady }: MakePackProps) {
  const [asked, setAsked] = useState(0)
  const [problem, setProblem] = useState<string>()
  const writing = !problem && (asked > 0 || status === 'generating')

  useEffect(() => {
    if (!writing) return
    let left = false
    generateReteachPack(testId).then(
      () => !left && onReady(),
      (e: unknown) => !left && setProblem(messageOf(e)),
    )
    return () => {
      left = true
    }
  }, [writing, asked, testId, onReady])

  if (writing)
    return (
      <div role="status">
        <EmptyState
          icon={<LoaderCircle className="animate-spin" />}
          title="Writing your reteach pack"
          description="Groups, a 40-minute plan and worksheets. This takes a minute or two. You can leave this page: we will let you know when it is ready."
        />
      </div>
    )
  return (
    <EmptyState
      icon={problem ? <AlertTriangle /> : <BookOpen />}
      title={
        problem || status === 'failed'
          ? 'The pack could not be written'
          : 'No reteach pack for this test yet'
      }
      description={
        problem ??
        'Get your class in groups by misconception, with a 40-minute plan and a worksheet for each group.'
      }
      action={
        <Button
          onClick={() => {
            setProblem(undefined)
            setAsked((n) => n + 1)
          }}
        >
          {problem || status === 'failed' ? 'Try again' : 'Write the pack'}
        </Button>
      }
    />
  )
}
