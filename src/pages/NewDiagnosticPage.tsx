import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, CardBody } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Stepper } from '@/components/ui/Stepper'
import { ChooseStep } from '@/features/find/ChooseStep'
import { PrintStep } from '@/features/find/PrintStep'
import { ProcessingPipeline } from '@/features/find/ProcessingPipeline'
import { UploadStep } from '@/features/find/UploadStep'
import { useAsync } from '@/lib/useAsync'
import { getClasses } from '@/services/mockApi'
import type { Topic } from '@/types'

const STEPS = ['Choose', 'Print sheet', 'Upload photos']

export function NewDiagnosticPage() {
  const { data: sections, error, reload } = useAsync(getClasses, 'classes')
  const [step, setStep] = useState(0)
  const [topic, setTopic] = useState<Topic>('fractions')
  const [sectionId, setSectionId] = useState('7A')
  const [reading, setReading] = useState<number>()

  const section = sections?.find((s) => s.id === sectionId)
  const topicLabel = topic[0].toUpperCase() + topic.slice(1)

  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <PageHeader
        title="New diagnostic"
        subtitle="Ten questions, printed on one page. Photograph the answer sheets and we show you which misconceptions your class holds."
      />

      <Stepper steps={STEPS} current={step} label="New diagnostic steps" />

      <p className="flex items-start gap-2 rounded-lg border border-info-100 bg-info-50 px-4 py-3 text-sm text-info-700">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Only answer sheets are photographed. Roll numbers, not names, are used in AI processing.
      </p>

      <Card>
        <CardBody className="space-y-6 sm:p-6">
          <h2 className="text-lg font-semibold">
            {reading ? `Reading ${reading} sheets` : STEPS[step]}
          </h2>

          {reading ? (
            <ProcessingPipeline total={reading} />
          ) : step === 0 ? (
            <ChooseStep
              topic={topic}
              sectionId={sectionId}
              sections={sections}
              onTopic={setTopic}
              onSection={setSectionId}
            />
          ) : step === 1 && section ? (
            <PrintStep topic={topic} topicLabel={topicLabel} section={section} />
          ) : (
            <UploadStep onRead={setReading} />
          )}

          {!reading && (
            <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
              {step > 0 ? (
                <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => setStep(step - 1)}>
                  Back
                </Button>
              ) : (
                <span />
              )}
              {step < STEPS.length - 1 && (
                <Button
                  iconRight={<ArrowRight />}
                  disabled={!section}
                  onClick={() => setStep(step + 1)}
                >
                  {step === 0 ? 'Next: print sheet' : 'Next: upload photos'}
                </Button>
              )}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
