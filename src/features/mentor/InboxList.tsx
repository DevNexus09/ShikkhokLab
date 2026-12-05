import { ChevronRight, MessageSquare } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import type { MentorInboxItem } from '@/types'

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function InboxList({ items }: { items: MentorInboxItem[] }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {items.map(({ session: s, teacherName, note, commentCount }) => {
        const isNew = s.mentorStatus === 'pending'
        return (
          <li key={s.id} className="relative hover:bg-muted-50">
            <div className="flex items-start gap-3 p-4">
              <Avatar name={teacherName} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link
                    to={`/app/mentor/review/${s.id}`}
                    className="font-semibold after:absolute after:inset-0 hover:text-primary-700"
                  >
                    {teacherName}
                  </Link>
                  <Badge tone={isNew ? 'accent' : 'success'} dot>
                    {isNew ? 'New' : 'Reviewed'}
                  </Badge>
                </div>
                <p className="text-sm">{s.title}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-600">
                  <span className="capitalize">{s.topic}</span>
                  <time dateTime={s.date}>{fmtDate(s.date)}</time>
                  <span>
                    Coach score <strong className="text-ink">{s.overall.toFixed(1)}</strong> / 5
                  </span>
                  {commentCount > 0 && (
                    <span className="flex items-center gap-1">
                      <MessageSquare aria-hidden="true" className="size-3.5" />
                      {commentCount} comments
                    </span>
                  )}
                </p>
                <p className="line-clamp-2 text-sm text-muted-700 italic">“{note}”</p>
              </div>
              <ChevronRight aria-hidden="true" className="mt-1 size-5 shrink-0 text-muted-400" />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
