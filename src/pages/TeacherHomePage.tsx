import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useRole } from '@/context/useRole'
import { HomeGreeting } from '@/features/home/HomeGreeting'
import { LoopTracker } from '@/features/home/LoopTracker'
import { PracticeScenarios } from '@/features/home/PracticeScenarios'
import { QuickActions } from '@/features/home/QuickActions'
import { PracticeHours, ReadinessCard } from '@/features/home/Readiness'
import { RecentPractice } from '@/features/home/RecentPractice'
import { RecheckChart } from '@/features/home/RecheckChart'
import { TopMisconceptions } from '@/features/home/TopMisconceptions'
import { useAsync } from '@/lib/useAsync'
import { getReCheck, getTeachers } from '@/services/mockApi'

// shortcut: "active" = still held by 3+ students after the re-check; move to mockApi if other screens need it.
const ACTIVE_MIN = 3

function ActiveLine() {
  const { data } = useAsync(() => getReCheck('t-7a-fractions'), 'recheck:t-7a-fractions')
  if (!data) return <Skeleton className="h-5 w-64" />
  const active = data.results.filter((r) => r.after >= ACTIVE_MIN).length
  return (
    <p>
      <strong className="text-danger-700">{active} misconceptions</strong> still active in 7A after
      the fractions re-check.
    </p>
  )
}

/**
 * Desktop: 12 columns, laid out in rows (8 + 4) so paired cards share a top edge and height.
 * Tablet: 2 columns. Mobile: 1 column. `order-*` fixes the reading order below lg.
 */
export function TeacherHomePage() {
  const { role } = useRole()
  const { data: teachers, error, reload } = useAsync(getTeachers, 'teachers')
  const isNew = role === 'newTeacher'
  const me = teachers?.find((t) => t.role === (isNew ? 'newTeacher' : 'teacher'))

  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <HomeGreeting
        name={me?.name}
        line={
          isNew ? (
            'Your first class is coming up. Rehearse the common mix-ups first.'
          ) : (
            <ActiveLine />
          )
        }
      />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-12">
        {isNew ? (
          <>
            <PracticeScenarios className="order-1 md:col-span-2 lg:order-none lg:col-span-8" />
            <ReadinessCard className="order-2 lg:order-none lg:col-span-4" />
            <QuickActions
              practiseOnly
              className="order-4 md:col-span-2 lg:order-none lg:col-span-8"
            />
            <PracticeHours className="order-3 lg:order-none lg:col-span-4" />
          </>
        ) : (
          <>
            <LoopTracker className="md:col-span-2 lg:col-span-8" />
            <QuickActions className="md:col-span-2 lg:col-span-4" />
            <TopMisconceptions className="md:col-span-2 lg:col-span-8" />
            <RecheckChart className="lg:col-span-4" />
            <RecentPractice className="lg:col-span-12" />
          </>
        )}
      </div>
    </div>
  )
}
