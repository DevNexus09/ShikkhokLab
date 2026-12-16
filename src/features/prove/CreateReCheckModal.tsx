import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'
import { checkStepPath } from '@/features/check/checkFormat'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { useAsync } from '@/lib/useAsync'
import { createReCheck, getReCheckDraft, getTests } from '@/services/api'
import { ReCheckPreview } from './ReCheckPreview'

const STEPS = ['Choose test', 'Preview']

type CreateReCheckModalProps = {
  open: boolean
  onClose: () => void
  initialTestId?: string
}

export function CreateReCheckModal({ open, onClose, initialTestId }: CreateReCheckModalProps) {
  const { data: all } = useAsync(getTests, 'tests')
  const tests = all?.filter((t) => t.status === 'completed' && !t.hasRecheck)
  const [picked, setTestId] = useState(initialTestId)
  const testId = (tests?.find((t) => t.id === picked) ?? tests?.[0])?.id
  const [step, setStep] = useState(0)
  const [deselected, setDeselected] = useState(new Set<string>())
  const navigate = useNavigate()
  const { busy, error, run } = useSubmit()
  const { data: draft, error: draftError } = useAsync(
    () => (testId ? getReCheckDraft(testId) : Promise.resolve(undefined)),
    `recheck-draft:${testId}`,
  )

  const selected = new Set(
    draft?.misconceptions.map((m) => m.id).filter((id) => !deselected.has(id)),
  )
  const questions =
    draft?.questions.filter((q) => q.predicted.some((p) => selected.has(p.misconceptionId))) ?? []

  const toggle = (id: string) =>
    setDeselected((d) => {
      const next = new Set(d)
      if (!next.delete(id)) next.add(id)
      return next
    })

  if (tests?.length === 0)
    return (
      <Modal open={open} onClose={onClose} title="Create a re-check">
        <p>
          A re-check follows a class check, once for each. Check a class first, then come back here.
        </p>
      </Modal>
    )

  const create = () =>
    run(async () => {
      if (!testId) return
      const { sheetsId } = await createReCheck(testId, [...selected])
      navigate(sheetsId ? checkStepPath(sheetsId, 'print') : `/app/prove/${testId}`)
    })

  const footer = (
    <div className="flex w-full flex-wrap justify-between gap-2">
      {step > 0 ? (
        <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => setStep(0)}>
          Back
        </Button>
      ) : (
        <span />
      )}
      {step === 0 ? (
        <Button iconRight={<ArrowRight />} disabled={!draft} onClick={() => setStep(1)}>
          Next
        </Button>
      ) : (
        <Button
          iconRight={<ArrowRight />}
          loading={busy}
          disabled={questions.length === 0}
          onClick={() => void create()}
        >
          Create and print
        </Button>
      )}
    </div>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create a re-check"
      description="Up to five questions, same misconceptions, new numbers."
      footer={footer}
    >
      <div className="space-y-5">
        <Stepper steps={STEPS} current={step} label="Re-check steps" />
        <FormError>{error ?? draftError?.message}</FormError>
        {step === 0 ? (
          <Select
            label="Original Check test"
            hint="The re-check targets the misconceptions this test found."
            value={testId}
            onChange={(e) => {
              setTestId(e.target.value)
              setDeselected(new Set())
            }}
          >
            {tests?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.sectionName} · {t.title} ({t.date})
              </option>
            ))}
          </Select>
        ) : !draft ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <ReCheckPreview
            misconceptions={draft.misconceptions}
            selected={selected}
            onToggle={toggle}
            questions={questions}
          />
        )}
      </div>
    </Modal>
  )
}
