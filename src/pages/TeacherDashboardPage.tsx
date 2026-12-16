import { ChartLine, Lock } from 'lucide-react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { PageHeader } from '@/components/ui/PageHeader'
import { ClassTrendChart } from '@/features/dashboard/ClassTrendChart'
import { CoachScoreChart } from '@/features/dashboard/CoachScoreChart'
import { MovesThatWorked } from '@/features/dashboard/MovesThatWorked'
import { QuietShareCard } from '@/features/dashboard/QuietShareCard'
import { TeacherStats } from '@/features/dashboard/TeacherStats'
import { useAsync } from '@/lib/useAsync'
import { getTeacherDashboard } from '@/services/api'

export function TeacherDashboardPage() {
  const { data, error, reload } = useAsync(getTeacherDashboard, 'teacher-dashboard')

  return (
    <div className="space-y-6">
      <PageHeader title="My progress" subtitle="Your practice, your classes and what is working." />
      <p className="flex items-center gap-2 rounded-lg border border-info-100 bg-info-50 px-4 py-3 text-sm font-medium text-info-700">
        <Lock aria-hidden="true" className="size-4 shrink-0" />
        Only you can see this page.
      </p>
      {error ? (
        <ErrorState title="Could not load your progress" error={error} onRetry={reload} />
      ) : data?.sessionCount === 0 ? (
        <EmptyState
          icon={<ChartLine />}
          title="Nothing to show yet"
          description="Your scores and what worked appear here after your first practice session."
          action={<ButtonLink to="/app/practise">Start a practice</ButtonLink>}
        />
      ) : (
        <>
          <TeacherStats data={data} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CoachScoreChart data={data} />
            <ClassTrendChart trend={data?.classTrend} />
            <MovesThatWorked moves={data?.moves} />
            <QuietShareCard data={data?.quietShare} />
          </div>
        </>
      )}
    </div>
  )
}
