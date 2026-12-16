import { useState } from 'react'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useLanguage } from '@/context/useLanguage'
import { useToast } from '@/context/useToast'
import { messageOf } from '@/lib/validate'
import { screenshotUrl, setFeedbackStatus } from '@/services/api'
import type { FeedbackReport, FeedbackStatus } from '@/types'
import { time } from './format'

const STATUS: { value: FeedbackStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

/** What people sent with the feedback button, by how far we are with it. */
export function FeedbackPanel({ reports: loaded }: { reports: FeedbackReport[] }) {
  const { t } = useLanguage()
  const { toast } = useToast()
  const [reports, setReports] = useState(loaded)

  async function move(id: string, status: FeedbackStatus) {
    try {
      const changed = await setFeedbackStatus(id, status)
      setReports((all) => all.map((r) => (r.id === id ? changed : r)))
    } catch (e) {
      toast({ title: 'Not saved', description: messageOf(e), tone: 'error' })
    }
  }

  return (
    <div className="space-y-4">
      {STATUS.map(({ value, label }) => {
        const here = reports.filter((r) => r.status === value)
        return (
          <Card key={value}>
            <CardHeader title={`${label} (${here.length})`} />
            <CardBody>
              {here.length === 0 && <p className="text-muted-600">None.</p>}
              <ul className="divide-y divide-line">
                {here.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start gap-3 py-3">
                    <div className="min-w-0 flex-1 basis-64 space-y-1">
                      <p className="break-words whitespace-pre-wrap">{r.note}</p>
                      <p className="text-sm break-words text-muted-600">
                        {r.user}, {r.role ? t(`role.${r.role}`) : 'left the school'} · {r.school} ·{' '}
                        {time(r.createdAt)} · {r.page} · {r.version.slice(0, 7)}
                      </p>
                      {r.hasScreenshot && (
                        <a
                          href={screenshotUrl(r.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline"
                        >
                          Open screenshot
                        </a>
                      )}
                    </div>
                    <Select
                      label="Status"
                      value={r.status}
                      onChange={(e) => {
                        const next = STATUS.find((s) => s.value === e.target.value)
                        if (next) void move(r.id, next.value)
                      }}
                    >
                      {STATUS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </Select>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>
        )
      })}
    </div>
  )
}
