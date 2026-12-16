import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Skeleton } from '@/components/ui/Skeleton'
import { FeedbackPanel } from '@/features/admin/FeedbackPanel'
import { JobsPanel } from '@/features/admin/JobsPanel'
import { PilotPanel } from '@/features/admin/PilotPanel'
import { SchoolCard } from '@/features/admin/SchoolCard'
import { SpendPanel } from '@/features/admin/SpendPanel'
import { StaffCode } from '@/features/admin/StaffCode'
import { useAsync } from '@/lib/useAsync'
import {
  getAdminJobs,
  getAdminSchools,
  getAdminSpend,
  getFeedback,
  getPilot,
  needsStaffCode,
} from '@/services/api'

type View = 'schools' | 'pilot' | 'feedback' | 'jobs' | 'spend'

/** For our own staff (account.isPlatformAdmin), who may not belong to a school: so no app shell. */
export function AdminPage() {
  const [view, setView] = useState<View>('schools')
  return (
    <main id="main" tabIndex={-1} className="min-h-dvh bg-surface px-4 py-6 outline-none sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <PageHeader
          title="Admin console"
          subtitle="Every school on Shikkhok Lab. Opening a user list is written to the audit log."
          actions={
            <Link
              to="/app"
              className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline"
            >
              Back to the app
            </Link>
          }
        />
        <SegmentedControl
          label="Show"
          value={view}
          onChange={setView}
          options={[
            { value: 'schools', label: 'Schools' },
            { value: 'pilot', label: 'Pilot' },
            { value: 'feedback', label: 'Feedback' },
            { value: 'jobs', label: 'Jobs' },
            { value: 'spend', label: 'AI spend' },
          ]}
        />
        {view === 'schools' && (
          <Panel key="schools" name="admin-schools" load={getAdminSchools}>
            {(schools) => (
              <div className="space-y-4">
                {schools.map((school) => (
                  <SchoolCard key={school.id} school={school} />
                ))}
              </div>
            )}
          </Panel>
        )}
        {view === 'pilot' && (
          <Panel key="pilot" name="admin-pilot" load={getPilot}>
            {(schools) => <PilotPanel schools={schools} />}
          </Panel>
        )}
        {view === 'feedback' && (
          <Panel key="feedback" name="admin-feedback" load={getFeedback}>
            {(reports) => <FeedbackPanel reports={reports} />}
          </Panel>
        )}
        {view === 'jobs' && (
          <Panel key="jobs" name="admin-jobs" load={getAdminJobs}>
            {(jobs) => <JobsPanel jobs={jobs} />}
          </Panel>
        )}
        {view === 'spend' && (
          <Panel key="spend" name="admin-spend" load={getAdminSpend}>
            {(rows) => <SpendPanel rows={rows} />}
          </Panel>
        )}
      </div>
    </main>
  )
}

interface PanelProps<T> {
  name: string
  load: () => Promise<T>
  children: (data: T) => ReactNode
}

/** One view's data, or the code form when this browser has not typed a code yet. */
function Panel<T>({ name, load, children }: PanelProps<T>) {
  const { data, error, reload } = useAsync(load, name)
  if (needsStaffCode(error)) return <StaffCode onOpened={reload} />
  if (error) return <ErrorState error={error} onRetry={reload} />
  return data ? children(data) : <Skeleton className="h-64" />
}
