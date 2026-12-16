import { Inbox, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tabs } from '@/components/ui/Tabs'
import { AgreementCard } from '@/features/mentor/AgreementCard'
import { InboxList } from '@/features/mentor/InboxList'
import { useRole } from '@/context/useRole'
import { useAsync } from '@/lib/useAsync'
import { getMentorInbox } from '@/services/api'

const FILTERS = [
  { id: 'pending', label: 'New' },
  { id: 'reviewed', label: 'Reviewed' },
  { id: 'all', label: 'All' },
]

export function MentorInboxPage() {
  const inbox = useAsync(getMentorInbox, 'mentor-inbox')
  const { account } = useRole()
  const [filter, setFilter] = useState('pending')

  const items = inbox.data?.filter((i) => filter === 'all' || i.session.mentorStatus === filter)
  const newCount = inbox.data?.filter((i) => i.session.mentorStatus === 'pending').length

  const list = inbox.error ? (
    <ErrorState error={inbox.error} onRetry={inbox.reload} />
  ) : !items ? (
    <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading shared sessions">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  ) : items.length === 0 ? (
    <EmptyState
      icon={<Inbox />}
      title={filter === 'pending' ? 'All caught up' : 'Nothing here yet'}
      description="When a teacher shares a practice session with you, it appears here."
    />
  ) : (
    <InboxList items={items} />
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mentor inbox"
        subtitle={
          account?.designation
            ? `${account.name} · ${account.designation}`
            : 'Practice sessions teachers have shared with you'
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <section aria-label="Shared sessions" className="min-w-0 space-y-4 lg:col-span-8">
          <Tabs
            label="Filter sessions"
            value={filter}
            onValueChange={setFilter}
            items={FILTERS.map((f) => ({
              ...f,
              label: f.id === 'pending' && newCount ? `New (${newCount})` : f.label,
              content: list,
            }))}
          />
        </section>

        <div className="space-y-6 lg:col-span-4">
          <AgreementCard />
          <p className="flex items-start gap-3 rounded-xl border border-primary-100 bg-primary-50 p-4 text-sm text-primary-900">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            Teachers choose which sessions to share. Practice stays safe to fail.
          </p>
        </div>
      </div>
    </div>
  )
}
