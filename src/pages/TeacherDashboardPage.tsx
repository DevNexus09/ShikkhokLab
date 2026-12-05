import { Lock } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { ClassTrendChart } from '@/features/dashboard/ClassTrendChart'
import { CoachScoreChart } from '@/features/dashboard/CoachScoreChart'
import { MovesThatWorked } from '@/features/dashboard/MovesThatWorked'
import { QuietShareCard } from '@/features/dashboard/QuietShareCard'
import { TeacherStats } from '@/features/dashboard/TeacherStats'
import { useAsync } from '@/lib/useAsync'
import { getTeacherDashboard } from '@/services/mockApi'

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
        <p role="alert" className="text-danger-700">
          Could not load your progress.{' '}
          <button type="button" onClick={reload} className="font-semibold underline">
            Try again
          </button>
        </p>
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
