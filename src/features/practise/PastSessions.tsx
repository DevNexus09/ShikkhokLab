import { ChevronRight, Share2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import type { SessionSummary } from '@/types'

const scoreTone = (s: number): BadgeTone => (s >= 4 ? 'success' : s >= 3 ? 'info' : 'warning')
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const fmtDuration = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

const Score = ({ s }: { s: SessionSummary }) => (
  <Badge tone={scoreTone(s.overall)}>
    <span className="sr-only">Coach score </span>
    {s.overall.toFixed(1)} / 5
  </Badge>
)

const Shared = ({ s }: { s: SessionSummary }) =>
  s.mentorStatus === 'not-shared' ? null : (
    <Badge tone="accent" icon={<Share2 />}>
      Shared with mentor
    </Badge>
  )

export function PastSessions({ sessions }: { sessions: SessionSummary[] }) {
  return (
    <Card>
      <CardHeader
        title="Past sessions"
        description="Open one to replay it with the coach's notes."
      />

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-muted-50 text-xs font-semibold tracking-wide text-muted-700 uppercase">
            <tr>
              {['Session', 'Topic', 'Date', 'Length', 'Coach score', ''].map((h, i) => (
                <th key={i} scope="col" className="px-4 py-3">
                  {h || <span className="sr-only">Mentor</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sessions.map((s) => (
              <tr key={s.id} className="relative hover:bg-muted-50">
                <th scope="row" className="px-4 py-3 font-semibold">
                  <Link
                    to={`/app/practise/feedback/${s.id}`}
                    className="rounded after:absolute after:inset-0 hover:text-primary-700"
                  >
                    {s.title}
                  </Link>
                </th>
                <td className="px-4 py-3 capitalize">{s.topic}</td>
                <td className="px-4 py-3 whitespace-nowrap">{fmtDate(s.date)}</td>
                <td className="px-4 py-3 tabular-nums">{fmtDuration(s.durationSec)}</td>
                <td className="px-4 py-3">
                  <Score s={s} />
                </td>
                <td className="px-4 py-3">
                  <Shared s={s} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {sessions.map((s) => (
          <li key={s.id}>
            <Link
              to={`/app/practise/feedback/${s.id}`}
              className="flex items-center gap-3 px-4 py-3 hover:bg-muted-50"
            >
              <span className="min-w-0 flex-1 space-y-1.5">
                <span className="block font-semibold">{s.title}</span>
                <span className="block text-sm text-muted-600">
                  <span className="capitalize">{s.topic}</span> · {fmtDate(s.date)} ·{' '}
                  {fmtDuration(s.durationSec)}
                </span>
                <span className="flex flex-wrap gap-2">
                  <Score s={s} />
                  <Shared s={s} />
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-600" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
