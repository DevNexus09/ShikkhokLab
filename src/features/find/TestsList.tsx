import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import type { TestStatus, TestSummary } from '@/types'

const statusTone: Record<TestStatus, BadgeTone> = {
  completed: 'success',
  processing: 'info',
  draft: 'neutral',
}
const statusLabel: Record<TestStatus, string> = {
  completed: 'Results ready',
  processing: 'Reading sheets',
  draft: 'Draft',
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function TopMisconception({ test }: { test: TestSummary }) {
  if (!test.topMisconceptionId) return <span className="text-muted-600">None found</span>
  return (
    <span>
      <span className="font-semibold text-ink">{test.topMisconceptionId}</span>{' '}
      {test.topMisconceptionTitle}
      <span className="text-muted-600">
        {' '}
        · {test.topMisconceptionCount}/{test.studentCount} students
      </span>
    </span>
  )
}

const Status = ({ status }: { status: TestStatus }) => (
  <Badge tone={statusTone[status]} dot>
    {statusLabel[status]}
  </Badge>
)

/** Table at md and up; stacked cards below. Every row links to its results. */
export function TestsList({ tests }: { tests: TestSummary[] }) {
  return (
    <>
      <Card className="hidden overflow-hidden md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-muted-50 text-xs font-semibold tracking-wide text-muted-700 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                Test
              </th>
              <th scope="col" className="px-4 py-3">
                Section
              </th>
              <th scope="col" className="px-4 py-3">
                Date
              </th>
              <th scope="col" className="px-4 py-3">
                Sheets read
              </th>
              <th scope="col" className="px-4 py-3">
                Top misconception
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {tests.map((t) => (
              <tr key={t.id} className="relative hover:bg-muted-50">
                <th scope="row" className="px-4 py-3 font-semibold text-ink">
                  {/* Stretched link: the whole row is clickable, one tab stop per row. */}
                  <Link
                    to={`/app/find/${t.id}`}
                    className="rounded after:absolute after:inset-0 hover:text-primary-700"
                  >
                    {t.title}
                  </Link>
                </th>
                <td className="px-4 py-3 whitespace-nowrap">{t.sectionName}</td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(t.date)}</td>
                <td className="px-4 py-3 tabular-nums">
                  {t.sheetsUploaded} / {t.studentCount}
                </td>
                <td className="px-4 py-3">
                  <TopMisconception test={t} />
                </td>
                <td className="px-4 py-3">
                  <Status status={t.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <ul className="space-y-3 md:hidden">
        {tests.map((t) => (
          <li key={t.id}>
            <Link
              to={`/app/find/${t.id}`}
              className="block rounded-xl border border-line bg-white p-4 shadow-soft hover:border-primary-300"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{t.title}</p>
                  <p className="text-sm text-muted-600">
                    {t.sectionName} · {formatDate(t.date)}
                  </p>
                </div>
                <ChevronRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-muted-600" />
              </div>
              <p className="mt-3 text-sm">
                <TopMisconception test={t} />
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-muted-700 tabular-nums">
                  {t.sheetsUploaded} / {t.studentCount} sheets read
                </span>
                <Status status={t.status} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
