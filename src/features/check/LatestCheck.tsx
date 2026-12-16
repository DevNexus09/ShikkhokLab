import { ArrowRight, BookOpen, Mic, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { ReactNode } from 'react'
import type { TestSummary } from '@/types'
import { STATUS, TOPIC_LABEL, formatDate } from './checkFormat'

/** The newest check with results, and the next steps it leads to (practise, reteach, prove). */
export function LatestCheck({ test }: { test: TestSummary }) {
  const status = STATUS[test.status]
  return (
    <Card className="overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">Latest check</Badge>
            <Badge tone={status.tone} dot>
              {status.label}
            </Badge>
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
              {TOPIC_LABEL[test.topic]} · {test.sectionName}
            </h2>
            <p className="mt-1 text-sm text-muted-600">
              {formatDate(test.date)} · {test.sheetsUploaded} of {test.studentCount} sheets read
            </p>
          </div>

          {test.topMisconceptionId ? (
            <div className="rounded-xl bg-danger-50 p-4">
              <p className="text-sm font-semibold text-danger-800">Most common misconception</p>
              <p className="mt-1 font-semibold text-ink">
                <span className="mr-1.5 rounded bg-white px-1.5 py-0.5 font-mono text-xs text-muted-700">
                  {test.topMisconceptionId}
                </span>
                {test.topMisconceptionTitle}
              </p>
              <ProgressBar
                className="mt-3"
                tone="danger"
                value={test.topMisconceptionCount}
                max={test.studentCount}
                label={`${test.topMisconceptionCount} of ${test.studentCount} students hold it`}
              />
            </div>
          ) : (
            <p className="rounded-xl bg-success-50 p-4 text-sm font-medium text-success-800">
              No common misconception found in this class.
            </p>
          )}

          <ButtonLink to={`/app/check/${test.id}`} className="w-full sm:w-auto">
            See full results <ArrowRight aria-hidden="true" />
          </ButtonLink>
        </div>

        <div className="border-t border-line bg-muted-50 p-5 sm:p-6 lg:border-t-0 lg:border-l">
          <h3 className="text-sm font-semibold text-ink">What to do next</h3>
          <ol className="mt-3 space-y-2">
            <NextStep
              to={`/app/practise?fromTest=${test.id}`}
              icon={<Mic />}
              title="Rehearse the reteach"
              text="Practise with AI students who hold these mix-ups"
            />
            <NextStep
              to={`/app/reteach/${test.id}`}
              icon={<BookOpen />}
              title="Get the reteach pack"
              text="Groups, activities and worksheets"
            />
            <NextStep
              to={test.hasRecheck ? `/app/prove/${test.id}` : `/app/prove?test=${test.id}`}
              icon={<TrendingUp />}
              title={test.hasRecheck ? 'See the re-check' : 'Plan a re-check'}
              text={
                test.hasRecheck
                  ? 'Before and after, student by student'
                  : 'Prove the reteach worked'
              }
            />
          </ol>
        </div>
      </div>
    </Card>
  )
}

type NextStepProps = { to: string; icon: ReactNode; title: string; text: string }

function NextStep({ to, icon, title, text }: NextStepProps) {
  return (
    <li>
      <ButtonLink
        to={to}
        variant="outline"
        className="h-auto w-full justify-start gap-3 py-2.5 text-left whitespace-normal"
      >
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 [&>svg]:size-[1.1rem]"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{title}</span>
          <span className="block text-xs font-normal text-muted-600">{text}</span>
        </span>
      </ButtonLink>
    </li>
  )
}
