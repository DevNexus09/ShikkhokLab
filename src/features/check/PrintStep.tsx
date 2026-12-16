import { Printer } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAsync } from '@/lib/useAsync'
import { getPrintedSheets } from '@/services/api'
import type { ClassSection, DiagnosticTest, PrintedSheet } from '@/types'
import { DiagnosticSheet } from './DiagnosticSheet'

type PrintStepProps = { test: DiagnosticTest; section: ClassSection }

export function PrintStep({ test, section }: PrintStepProps) {
  const {
    data: sheets,
    error,
    reload,
  } = useAsync(() => getPrintedSheets(test.id), `printed:${test.id}`)

  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!sheets) return <Skeleton className="mx-auto aspect-[210/297] w-full max-w-[794px]" />

  const sheet = (student: PrintedSheet, className?: string) => (
    <DiagnosticSheet
      key={student.roll}
      school={section.school}
      title={`Class ${section.classLevel} ${test.topic} ${test.recheckOf ? 're-check' : 'diagnostic'}`}
      sectionName={`Section ${section.section}`}
      questions={test.questions}
      student={student}
      className={className}
    />
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-700">
          Every student has their own copy ({sheets.length} pages), with their roll number in the
          square code. Print at 100% size, and keep the four black corners visible in your photos.
        </p>
        <Button onClick={() => window.print()} iconLeft={<Printer />} className="sm:shrink-0">
          Print sheets
        </Button>
      </div>
      <figure className="rounded-xl bg-muted-100 p-3 sm:p-6">
        {sheet(sheets[0], 'shadow-lift')}
        <figcaption className="mt-3 text-center text-xs text-muted-600">
          A4 preview of the first copy · {test.questions.length} questions · fixed answer boxes
        </figcaption>
      </figure>
      {createPortal(<div className="print-root">{sheets.map((s) => sheet(s))}</div>, document.body)}
    </div>
  )
}
