import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { FormError } from '@/features/login/FormError'
import { markReCheckPrinted, readSheets, type ProcessingProgress } from '@/services/api'
import type { ClassSection, DiagnosticTest } from '@/types'
import type { CheckStep } from './checkFormat'
import { FailedPhotos } from './FailedPhotos'
import { PrintStep } from './PrintStep'
import { ProcessingPipeline } from './ProcessingPipeline'
import { STEPS, STEP_OF } from './steps'
import { UploadStep } from './UploadStep'

type TestStepsProps = {
  test: DiagnosticTest
  sections: ClassSection[]
  step: CheckStep
  go: (testId: string, step: CheckStep) => void
}

/** Printing, uploading and reading one test. */
export function TestSteps({ test, sections, step, go }: TestStepsProps) {
  const [count, setCount] = useState(0)
  const [error, setError] = useState<string>()
  const section = sections.find((s) => s.id === test.sectionId) ?? sections[0]
  const total = count || section.students.length

  const read = useCallback(
    async (onProgress: (progress: ProcessingProgress) => void) => {
      setError(undefined)
      await readSheets(test.id, total, onProgress)
      return test.recheckOf ? `/app/prove/${test.recheckOf}` : `/app/check/${test.id}`
    },
    [test.id, test.recheckOf, total],
  )
  const failed = useCallback(
    (e: Error) => {
      setError(e.message)
      go(test.id, 'upload')
    },
    [go, test.id],
  )
  function printed() {
    // Only a label in the list of re-checks, so a failure must not hold the teacher up.
    if (test.recheckOf) void markReCheckPrinted(test.recheckOf).catch(() => undefined)
    go(test.id, 'upload')
  }
  const seen = new Set(test.answers.map((a) => a.studentId))

  return (
    <>
      <Card>
        <CardBody className="space-y-6 sm:p-6">
          <h2 className="text-lg font-semibold">
            {step === 'read'
              ? count
                ? `Reading ${count} sheets`
                : 'Reading sheets'
              : STEPS[STEP_OF[step]]}
          </h2>
          {step === 'read' ? (
            <ProcessingPipeline total={total} run={read} onError={failed} />
          ) : step === 'print' ? (
            <PrintStep test={test} section={section} />
          ) : (
            <>
              <FormError>{error}</FormError>
              <UploadStep
                testId={test.id}
                onRead={(n) => {
                  setCount(n)
                  go(test.id, 'read')
                }}
              />
            </>
          )}
          {step !== 'read' && (
            <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
              {step === 'upload' ? (
                <Button
                  variant="ghost"
                  iconLeft={<ArrowLeft />}
                  onClick={() => go(test.id, 'print')}
                >
                  Back
                </Button>
              ) : (
                <span />
              )}
              {step === 'print' && (
                <Button iconRight={<ArrowRight />} onClick={printed}>
                  Next: upload photos
                </Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>
      {step === 'upload' && (
        <FailedPhotos testId={test.id} missing={section.students.filter((s) => !seen.has(s.id))} />
      )}
    </>
  )
}
