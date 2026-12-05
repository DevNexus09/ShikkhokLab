import { ChevronRight, RefreshCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { TestSummary } from '@/types'
import { STATUS, TOPIC_LABEL, formatDate } from './checkFormat'

/** One past check in the list. The whole card links to its results. */
export function CheckCard({ test }: { test: TestSummary }) {
  const status = STATUS[test.status]
  return (
    <Link
      to={`/app/check/${test.id}`}
      className="group flex h-full flex-col rounded-xl border border-line bg-white p-4 shadow-soft transition-colors hover:border-primary-300 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="info">{TOPIC_LABEL[test.topic]}</Badge>
        <Badge tone={status.tone} dot>
          {status.label}
        </Badge>
        {test.hasRecheck && (
          <Badge tone="success" icon={<RefreshCcw />}>
            Re-checked
          </Badge>
        )}
      </div>

      <h3 className="mt-3 font-semibold text-ink group-hover:text-primary-800">
        {test.sectionName}
      </h3>
      <p className="text-sm text-muted-600">
        {formatDate(test.date)} · {test.sheetsUploaded}/{test.studentCount} sheets read
      </p>

      <div className="mt-4 flex-1">
        {test.topMisconceptionId ? (
          <>
            <p className="text-sm text-muted-700">
              <span className="font-semibold text-ink">{test.topMisconceptionId}</span>{' '}
              {test.topMisconceptionTitle}
            </p>
            <ProgressBar
              className="mt-2"
              size="sm"
              tone="danger"
              value={test.topMisconceptionCount}
              max={test.studentCount}
              label={`${test.topMisconceptionCount} of ${test.studentCount} students`}
            />
          </>
        ) : (
          <p className="text-sm text-muted-600">No common misconception found.</p>
        )}
      </div>

      <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-700">
        Open results
        <ChevronRight
          aria-hidden="true"
          className="size-4 transition-transform group-hover:translate-x-0.5"
        />
      </span>
    </Link>
  )
}
