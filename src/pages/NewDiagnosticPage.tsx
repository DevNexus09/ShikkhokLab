import { ArrowRight, ShieldCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { Stepper } from '@/components/ui/Stepper'
import type { CheckStep } from '@/features/check/checkFormat'
import { ChooseStep } from '@/features/check/ChooseStep'
import { STEPS, STEP_OF } from '@/features/check/steps'
import { TestSteps } from '@/features/check/TestSteps'
import { FormError } from '@/features/login/FormError'
import { useSubmit } from '@/features/login/useSubmit'
import { useAsync } from '@/lib/useAsync'
import { createTest, getClasses, getTest } from '@/services/api'
import type { ClassSection, DiagnosticTest, Topic } from '@/types'

/** The address holds the test and the step (?test=...&step=print), so a reload loses nothing. */
export function NewDiagnosticPage() {
  const [params, setParams] = useSearchParams()
  const testId = params.get('test')
  const asked = params.get('step')
  const step: CheckStep = asked === 'upload' || asked === 'read' ? asked : 'print'
  const go = useCallback(
    (test: string, next: CheckStep) => setParams({ test, step: next }),
    [setParams],
  )
  const { data: sections, error, reload } = useAsync(getClasses, 'classes')
  // The test just made, so the next step shows at once; after a reload it is fetched.
  const [created, setCreated] = useState<DiagnosticTest>()
  const loaded = useAsync<DiagnosticTest | undefined>(
    () => (testId && testId !== created?.id ? getTest(testId) : Promise.resolve(undefined)),
    `test:${testId === created?.id ? '' : testId}`,
  )
  const test = testId ? (testId === created?.id ? created : loaded.data) : undefined

  const problem = error ?? loaded.error
  if (problem)
    return (
      <ErrorState
        error={problem}
        onRetry={() => {
          reload()
          loaded.reload()
        }}
      />
    )

  return (
    <div className="space-y-6">
      <PageHeader
        title={test?.recheckOf ? 'Re-check' : 'New check'}
        subtitle={
          test?.recheckOf
            ? 'The same misconceptions with new numbers. Photograph the answer sheets to see before and after.'
            : 'Ten questions, printed on one page. Photograph the answer sheets and we show you which misconceptions your class holds.'
        }
      />
      <Stepper steps={STEPS} current={testId ? STEP_OF[step] : 0} label="New check steps" />
      <p className="flex items-start gap-2 rounded-lg border border-info-100 bg-info-50 px-4 py-3 text-sm text-info-700">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Only answer sheets are photographed. Only the answer boxes, never a name or roll number, are
        sent for AI reading.
      </p>
      {!testId ? (
        <Choose
          sections={sections}
          onCreated={(made) => {
            setCreated(made)
            go(made.id, 'print')
          }}
        />
      ) : test && sections ? (
        <TestSteps key={test.id} test={test} sections={sections} step={step} go={go} />
      ) : (
        <Skeleton className="h-96 w-full" />
      )}
    </div>
  )
}

function Choose({
  sections,
  onCreated,
}: {
  sections: ClassSection[] | undefined
  onCreated: (test: DiagnosticTest) => void
}) {
  const [topic, setTopic] = useState<Topic>('fractions')
  const [sectionId, setSectionId] = useState<string>()
  const { busy, error, run } = useSubmit()
  const section = sections?.find((s) => s.id === sectionId) ?? sections?.[0]

  return (
    <Card>
      <CardBody className="space-y-6 sm:p-6">
        <h2 className="text-lg font-semibold">{STEPS[0]}</h2>
        <ChooseStep
          topic={topic}
          sectionId={section?.id ?? ''}
          sections={sections}
          onTopic={setTopic}
          onSection={setSectionId}
        />
        <FormError>{error}</FormError>
        <div className="flex justify-end border-t border-line pt-5">
          <Button
            iconRight={<ArrowRight />}
            disabled={!section}
            loading={busy}
            onClick={() =>
              section && void run(async () => onCreated(await createTest(section.id, topic)))
            }
          >
            Next: print sheet
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
