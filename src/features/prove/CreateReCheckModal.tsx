import { ArrowLeft, ArrowRight, Printer } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'
import { DiagnosticSheet } from '@/features/check/DiagnosticSheet'
import { ProcessingPipeline } from '@/features/check/ProcessingPipeline'
import { UploadStep } from '@/features/check/UploadStep'
import { useAsync } from '@/lib/useAsync'
import { RECHECK_STAGES, getReCheckDraft, getTests } from '@/services/mockApi'
import { ReCheckPreview } from './ReCheckPreview'

const STEPS = ['Choose test', 'Preview', 'Print', 'Upload results']

// Module-level so the pipeline effect sees a stable function.
const provePath = (testId: string) => `/app/prove/${testId}`

type CreateReCheckModalProps = {
  open: boolean
  onClose: () => void
  initialTestId?: string
  initialStep?: number
}

export function CreateReCheckModal({
  open,
  onClose,
  initialTestId = 't-7a-fractions',
  initialStep = 0,
}: CreateReCheckModalProps) {
  const { data: tests } = useAsync(getTests, 'tests')
  const [testId, setTestId] = useState(initialTestId)
  const [step, setStep] = useState(initialStep)
  const [deselected, setDeselected] = useState(new Set<string>())
  const [reading, setReading] = useState<number>()
  const { data: draft } = useAsync(() => getReCheckDraft(testId), `recheck-draft:${testId}`)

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

  const sheet = draft && (
    <DiagnosticSheet
      school={draft.section.school}
      title={`Class ${draft.section.classLevel} ${draft.test.topic} re-check`}
      sectionName={`Section ${draft.section.section}`}
      questions={questions}
    />
  )

  const canNext = step === 0 ? Boolean(draft) : step === 1 ? questions.length > 0 : true

  const footer = !reading && (
    <div className="flex w-full flex-wrap justify-between gap-2">
      {step > 0 ? (
        <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => setStep(step - 1)}>
          Back
        </Button>
      ) : (
        <span />
      )}
      {step < STEPS.length - 1 && (
        <Button iconRight={<ArrowRight />} disabled={!canNext} onClick={() => setStep(step + 1)}>
          {step === 2 ? 'Next: upload results' : 'Next'}
        </Button>
      )}
    </div>
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reading ? `Reading ${reading} re-check sheets` : 'Create a re-check'}
      description="Five questions, same misconceptions, new numbers."
      footer={footer}
    >
      <div className="space-y-5">
        {!reading && <Stepper steps={STEPS} current={step} label="Re-check steps" />}

        {reading ? (
          <ProcessingPipeline total={reading} stages={RECHECK_STAGES} resultsPath={provePath} />
        ) : step === 0 ? (
          <Select
            label="Original Check test"
            hint="The re-check targets the misconceptions this test found."
            value={testId}
            onChange={(e) => {
              setTestId(e.target.value)
              setDeselected(new Set())
            }}
          >
            {tests
              ?.filter((t) => t.status === 'completed')
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.sectionName} · {t.title} ({t.date})
                </option>
              ))}
          </Select>
        ) : !draft ? (
          <Skeleton className="h-64 w-full" />
        ) : step === 1 ? (
          <ReCheckPreview
            misconceptions={draft.misconceptions}
            selected={selected}
            onToggle={toggle}
            questions={questions}
          />
        ) : step === 2 ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-700">
              Print one sheet per student ({draft.section.students.length} copies).
            </p>
            <Button iconLeft={<Printer />} onClick={() => window.print()}>
              Print re-check sheets
            </Button>
            <div className="rounded-xl bg-muted-100 p-3">{sheet}</div>
          </div>
        ) : (
          <UploadStep onRead={setReading} />
        )}
      </div>
      {open &&
        step === 2 &&
        sheet &&
        createPortal(<div className="print-root">{sheet}</div>, document.body)}
    </Modal>
  )
}
