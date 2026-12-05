import { BookOpen, Mic, Printer } from 'lucide-react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAsync } from '@/lib/useAsync'
import { getReCheck } from '@/services/mockApi'
import type { CheckResults } from '@/types'
import { DiagnosticSheet } from './DiagnosticSheet'

type ResultsHeaderProps = { results: CheckResults; needCheck: number }

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** Prints the 5-question re-check through the same print-only sheet as a new diagnostic. */
function PrintRecheck({ results }: { results: CheckResults }) {
  const { test, section } = results
  const { data, error } = useAsync(() => getReCheck(test.id), `recheck:${test.id}`)
  return (
    <>
      <Button
        variant="outline"
        iconLeft={<Printer />}
        disabled={!data}
        title={error ? 'No re-check is set up for this test yet' : undefined}
        onClick={() => window.print()}
      >
        Print re-check
      </Button>
      {data &&
        createPortal(
          <div className="print-root">
            <DiagnosticSheet
              school={section.school}
              title={`Class ${section.classLevel} ${test.topic} re-check`}
              sectionName={`Section ${section.section}`}
              questions={data.questions}
            />
          </div>,
          document.body,
        )}
    </>
  )
}

export function ResultsHeader({ results, needCheck }: ResultsHeaderProps) {
  const { test, section } = results
  const total = test.sheetsUploaded
  // A sheet is auto-read when none of its answers is still waiting for the teacher.
  const autoRead = total - needCheck

  return (
    <PageHeader
      title={test.title}
      subtitle={
        <>
          {section.name} · {formatDate(test.date)}
          <span className="mt-1 block text-sm font-medium text-ink">
            {total} sheets read · {autoRead} auto-read ·{' '}
            <span className={needCheck ? 'text-warning-700' : 'text-success-700'}>
              {needCheck ? `${needCheck} need your check` : 'all checked'}
            </span>
          </span>
        </>
      }
      actions={
        <>
          <ButtonLink to={`/app/practise?fromTest=${test.id}`}>
            <Mic aria-hidden="true" /> Rehearse this
          </ButtonLink>
          <ButtonLink to={`/app/reteach/${test.id}`} variant="outline">
            <BookOpen aria-hidden="true" /> Reteach pack
          </ButtonLink>
          <PrintRecheck results={results} />
        </>
      }
    />
  )
}
