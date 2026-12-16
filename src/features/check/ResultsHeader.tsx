import { BookOpen, Mic, TrendingUp } from 'lucide-react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { PageHeader } from '@/components/ui/PageHeader'
import type { CheckResults } from '@/types'

type ResultsHeaderProps = { results: CheckResults; needCheck: number }

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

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
        test.recheckOf ? (
          <ButtonLink to={`/app/prove/${test.recheckOf}`}>
            <TrendingUp aria-hidden="true" /> Before and after
          </ButtonLink>
        ) : (
          <>
            <ButtonLink to={`/app/practise?fromTest=${test.id}`}>
              <Mic aria-hidden="true" /> Rehearse this
            </ButtonLink>
            <ButtonLink to={`/app/reteach/${test.id}`} variant="outline">
              <BookOpen aria-hidden="true" /> Reteach pack
            </ButtonLink>
            <ButtonLink to={`/app/prove?test=${test.id}`} variant="outline">
              <TrendingUp aria-hidden="true" /> Re-check
            </ButtonLink>
          </>
        )
      }
    />
  )
}
