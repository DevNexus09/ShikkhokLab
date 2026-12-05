import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { CheckCard } from '@/features/check/CheckCard'
import { CheckSteps } from '@/features/check/CheckSteps'
import { TOPIC_LABEL } from '@/features/check/checkFormat'
import { LatestCheck } from '@/features/check/LatestCheck'
import { useLanguage } from '@/context/useLanguage'
import { cn } from '@/lib/cn'
import { useAsync } from '@/lib/useAsync'
import { getClasses, getTests } from '@/services/mockApi'
import type { Topic } from '@/types'

const TOPICS: ('all' | Topic)[] = ['all', 'fractions', 'decimals', 'ratio']

export function CheckListPage() {
  const { t } = useLanguage()
  const tests = useAsync(getTests, 'tests')
  const classes = useAsync(getClasses, 'classes')
  const [topic, setTopic] = useState<'all' | Topic>('all')
  const [section, setSection] = useState('all')

  const latest = tests.data?.find((x) => x.status === 'completed')
  const rows = tests.data?.filter(
    (x) => (topic === 'all' || x.topic === topic) && (section === 'all' || x.sectionId === section),
  )

  const newCheck = (
    <ButtonLink to="/app/check/new">
      <Plus aria-hidden="true" /> Start a new check
    </ButtonLink>
  )

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('nav.check')}
        subtitle="Find out which misconceptions your class holds, and who holds each one, from a single 10-question sheet."
        actions={newCheck}
      />

      <CheckSteps />

      {tests.error ? (
        <ErrorState error={tests.error} onRetry={tests.reload} />
      ) : !tests.data ? (
        <Skeleton className="h-72 w-full" />
      ) : latest ? (
        <LatestCheck test={latest} />
      ) : (
        <EmptyState
          icon={<ClipboardList />}
          title="Run your first check"
          description="Print the sheet, give it in class, then photograph the answers. Results appear in minutes."
          action={newCheck}
        />
      )}

      {tests.data && tests.data.length > 0 && (
        <section aria-labelledby="all-checks" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="all-checks" className="font-display text-lg font-bold text-ink">
              All checks
            </h2>
            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <div role="group" aria-label="Filter by topic" className="flex flex-wrap gap-1.5">
                {TOPICS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    aria-pressed={topic === x}
                    onClick={() => setTopic(x)}
                    className={cn(
                      'min-h-11 rounded-full border px-4 text-sm font-medium transition-colors sm:min-h-9',
                      topic === x
                        ? 'border-primary-600 bg-primary-600 text-white'
                        : 'border-line-strong bg-white text-muted-700 hover:border-primary-300 hover:text-ink',
                    )}
                  >
                    {x === 'all' ? 'All topics' : TOPIC_LABEL[x]}
                  </button>
                ))}
              </div>
              <div className="w-full sm:w-48">
                <Select
                  label="Section"
                  hideLabel
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="sm:min-h-9 sm:py-1.5"
                >
                  <option value="all">All sections</option>
                  {classes.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>

          {rows && rows.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((x) => (
                <li key={x.id}>
                  <CheckCard test={x} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<ClipboardList />}
              title="No checks match"
              description="Try another topic or section, or run a check for this one."
              action={
                <ButtonLink to="/app/check/new" variant="outline">
                  Start a new check
                </ButtonLink>
              }
            />
          )}
        </section>
      )}
    </div>
  )
}
