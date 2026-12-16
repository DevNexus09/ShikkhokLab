import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { useToast } from '@/context/useToast'
import { buildRows } from '@/features/check/answerCells'
import { checkStepPath } from '@/features/check/checkFormat'
import { FailedPhotos } from '@/features/check/FailedPhotos'
import { MisconceptionResultCard } from '@/features/check/MisconceptionResultCard'
import { ReadCheckCard } from '@/features/check/ReadCheckCard'
import { ResultsHeader } from '@/features/check/ResultsHeader'
import { ResultsStats } from '@/features/check/ResultsStats'
import { StudentHeatmap } from '@/features/check/StudentHeatmap'
import { StudentList } from '@/features/check/StudentList'
import { UnnamedPatterns } from '@/features/check/UnnamedPatterns'
import { useAsync } from '@/lib/useAsync'
import { messageOf } from '@/lib/validate'
import { confirmAnswer, cropUrl, getCheckResults } from '@/services/api'
import type { CheckResults, LowConfidenceRead } from '@/types'

const readKey = (r: LowConfidenceRead) => `${r.studentId}:${r.questionNumber}`

function Section({
  title,
  hint,
  children,
}: {
  title: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted-600">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Results({ results: loaded }: { results: CheckResults }) {
  const { toast } = useToast()
  const [results, setResults] = useState(loaded)
  const { test, section, summary } = results
  const [saving, setSaving] = useState<string>()
  const rows = useMemo(() => buildRows(results), [results])

  const pending = test.lowConfidence
  const resolved = loaded.test.lowConfidence.length - pending.length
  const sheetsToCheck = new Set(pending.map((r) => r.studentId)).size
  const seen = new Set(test.answers.map((a) => a.studentId))
  const missing = section.students.filter((s) => !seen.has(s.id))
  const studentOf = (id: string) => section.students.find((s) => s.id === id)

  async function resolve(read: LowConfidenceRead, answer: string) {
    setSaving(readKey(read))
    try {
      const after = await confirmAnswer(test.id, read.studentId, read.questionNumber, answer)
      const left = after.test.lowConfidence.length
      setResults(after)
      toast({
        title: `Q${read.questionNumber} saved as ${answer || 'empty'}`,
        description: left ? `${left} reads left to check.` : 'Every answer is now checked.',
        tone: 'success',
      })
    } catch (e) {
      toast({ title: 'Not saved', description: messageOf(e), tone: 'error' })
    }
    setSaving(undefined)
  }

  const views = [
    {
      id: 'misconception',
      label: 'By misconception',
      content: (
        <ul className="grid gap-4 xl:grid-cols-2">
          {summary.map((item) => (
            <li key={item.misconception.id}>
              <MisconceptionResultCard item={item} test={test} total={section.students.length} />
            </li>
          ))}
        </ul>
      ),
    },
    {
      id: 'student',
      label: 'By student',
      content: (
        <>
          <div className="hidden md:block">
            <StudentHeatmap rows={rows} questions={test.questions.length} />
          </div>
          <div className="md:hidden">
            <StudentList rows={rows} questions={test.questions.length} />
          </div>
        </>
      ),
    },
  ]

  return (
    <div className="space-y-8">
      <ResultsHeader results={results} needCheck={sheetsToCheck} />
      {missing.length > 0 && (
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-info-100 bg-info-50 p-4 text-info-700">
          {missing.length} of {section.students.length} students have no sheet here yet.
          <ButtonLink to={checkStepPath(test.id, 'upload')} variant="outline" size="sm">
            Add more photos
          </ButtonLink>
        </p>
      )}
      <ResultsStats results={results} resolvedReads={resolved} />

      <FailedPhotos testId={test.id} missing={missing} />

      <Section
        title="What your class holds"
        hint="Sorted by how many students hold each misconception. Open a card to see the evidence."
      >
        <Tabs label="Results view" items={views} />
      </Section>

      <Section
        title="Needs your check"
        hint="The two reads of these answers disagreed. Pick the right one so the counts stay honest."
      >
        {pending.length === 0 ? (
          <p className="flex items-center gap-2 rounded-xl border border-success-100 bg-success-50 p-4 font-medium text-success-700">
            <CheckCircle2 aria-hidden="true" className="size-5" /> All answers checked.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pending.map((r) => (
              <li key={readKey(r)}>
                <ReadCheckCard
                  read={r}
                  photoUrl={cropUrl(test.id, r)}
                  busy={saving !== undefined}
                  student={studentOf(r.studentId)}
                  onResolve={(answer) => void resolve(r, answer)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {test.unmatchedClusters.length > 0 && (
        <Section
          title="Unnamed patterns"
          hint="Several students gave the same wrong answer, but it matches nothing in the bank yet."
        >
          <UnnamedPatterns clusters={test.unmatchedClusters} questions={test.questions} />
        </Section>
      )}
    </div>
  )
}

export function CheckResultsPage() {
  const { testId = '' } = useParams()
  const { data, error } = useAsync(() => getCheckResults(testId), `check:${testId}`)

  if (error)
    return (
      <EmptyState
        icon={<AlertTriangle />}
        title="We couldn't find that test"
        description={error.message}
        action={<ButtonLink to="/app/check">Back to Check</ButtonLink>}
      />
    )
  if (!data)
    return (
      <div className="space-y-6" role="status" aria-busy="true" aria-label="Loading results">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  return <Results key={testId} results={data} />
}
