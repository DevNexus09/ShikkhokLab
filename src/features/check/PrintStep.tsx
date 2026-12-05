import { Printer } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getSheetQuestions } from '@/services/mockApi'
import type { ClassSection, Topic } from '@/types'
import { DiagnosticSheet } from './DiagnosticSheet'

type PrintStepProps = { topic: Topic; topicLabel: string; section: ClassSection }

export function PrintStep({ topic, topicLabel, section }: PrintStepProps) {
  const { data: questions } = useAsync(() => getSheetQuestions(topic), `sheet:${topic}`)

  if (!questions) return <Skeleton className="mx-auto aspect-[210/297] w-full max-w-[794px]" />

  const sheet = (
    <DiagnosticSheet
      school={section.school}
      title={`Class ${section.classLevel} ${topicLabel} diagnostic`}
      sectionName={`Section ${section.section}`}
      questions={questions}
      className="shadow-lift"
    />
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-700">
          Print one sheet per student ({section.students.length} copies). Keep the black corner
          squares visible when you photograph them.
        </p>
        <Button onClick={() => window.print()} iconLeft={<Printer />} className="sm:shrink-0">
          Print sheets
        </Button>
      </div>
      <figure className="rounded-xl bg-muted-100 p-3 sm:p-6">
        {sheet}
        <figcaption className="mt-3 text-center text-xs text-muted-600">
          A4 preview · 10 questions · fixed answer boxes
        </figcaption>
      </figure>
      {createPortal(<div className="print-root">{sheet}</div>, document.body)}
    </div>
  )
}
