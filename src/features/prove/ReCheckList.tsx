import { ArrowRight, FileSearch, Printer, Upload } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import type { ReCheckRow, ReCheckStatus } from '@/types'
import { formatDate } from './format'

const status: Record<ReCheckStatus, { label: string; tone: BadgeTone }> = {
  'not-printed': { label: 'Not printed', tone: 'neutral' },
  printed: { label: 'Printed', tone: 'warning' },
  'results-in': { label: 'Results in', tone: 'success' },
}

type ReCheckListProps = {
  rows: ReCheckRow[]
  /** The re-check being opened, if any. */
  opening?: string
  onContinue: (row: ReCheckRow) => void
}

export function ReCheckList({ rows, opening, onContinue }: ReCheckListProps) {
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const { recheck, test } = row
        const s = status[recheck.status]
        const done = recheck.status === 'results-in'
        const fr = recheck.results.length
          ? recheck.results.reduce((best, r) => (r.before > best.before ? r : best))
          : undefined
        return (
          <li
            key={recheck.id}
            className="flex flex-col gap-4 rounded-xl border border-line bg-white p-4 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-5"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-ink">
                  {test.sectionName} · {test.title.replace('diagnostic', 're-check')}
                </h2>
                <Badge tone={s.tone} dot>
                  {s.label}
                </Badge>
              </div>
              <p className="text-sm text-muted-600">
                {recheck.questions.length} questions · created {formatDate(recheck.date)}
              </p>
              <p className="text-sm">
                <FileSearch aria-hidden="true" className="mr-1 inline size-4 text-muted-600" />
                Original:{' '}
                <Link
                  to={`/app/check/${test.id}`}
                  className="font-medium text-primary-700 underline underline-offset-2"
                >
                  {test.title}, {formatDate(test.date)}
                </Link>
              </p>
              {fr && (
                <p className="text-sm font-medium text-success-700">
                  {fr.misconceptionId}: {fr.before} → {fr.after} students
                </p>
              )}
            </div>
            <div className="sm:shrink-0">
              {done ? (
                <ButtonLink to={`/app/prove/${test.id}`} className="w-full sm:w-auto">
                  View before / after <ArrowRight aria-hidden="true" />
                </ButtonLink>
              ) : (
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  loading={opening === recheck.id}
                  iconLeft={recheck.status === 'printed' ? <Upload /> : <Printer />}
                  onClick={() => onContinue(row)}
                >
                  {recheck.status === 'printed' ? 'Upload results' : 'Preview and print'}
                </Button>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
