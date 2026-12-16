import { lazy, Suspense } from 'react'
import { Navigate } from 'react-router-dom'
import { NAV } from '@/components/layout/nav'
import { Skeleton } from '@/components/ui/Skeleton'
import { useRole } from '@/context/useRole'
import { HomeGreeting } from '@/features/home/HomeGreeting'
import { LoopTracker } from '@/features/home/LoopTracker'
import { PracticeScenarios } from '@/features/home/PracticeScenarios'
import { QuickActions } from '@/features/home/QuickActions'
import { PracticeHours, ReadinessCard } from '@/features/home/Readiness'
import { TopMisconceptions } from '@/features/home/TopMisconceptions'
import { DEMO_LOOP, subjectOf, useLoop } from '@/features/home/useLoop'
import { cn } from '@/lib/cn'
import { useAsync } from '@/lib/useAsync'
import { getReCheck, getTests } from '@/services/api'

// The chart library is as big as the rest of the page: the page shows first, then its charts.
const RecheckChart = lazy(() =>
  import('@/features/home/RecheckChart').then((m) => ({ default: m.RecheckChart })),
)
const RecentPractice = lazy(() =>
  import('@/features/home/RecentPractice').then((m) => ({ default: m.RecentPractice })),
)

// shortcut: "active" = still held by 3+ students after the re-check; move to mockApi if other screens need it.
const ACTIVE_MIN = 3
const DEMO_TEST = 't-7a-fractions'
const WIDE = 'md:col-span-2 lg:col-span-8'

function ActiveLine() {
  const { data } = useAsync(() => getReCheck(DEMO_TEST), `recheck:${DEMO_TEST}`)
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
  const { account, role } = useRole()
  const isNew = role === 'newTeacher'
  // The demo tells one class's story; a real teacher sees their own newest check.
  const isDemo = Boolean(account?.isDemo)
  const { data: tests } = useAsync(getTests, 'tests')
  const newest = tests?.find((t) => t.status === 'completed')
  const loop = useLoop(isDemo || isNew ? undefined : newest)

  if (role === 'mentor' || role === 'principal') return <Navigate to={NAV[role][0].to} replace />

  return (
    <div className="space-y-6">
      <HomeGreeting
        name={account?.name}
        line={
          isNew ? (
            'Your first class is coming up. Rehearse the common mix-ups first.'
          ) : isDemo ? (
            <ActiveLine />
          ) : newest ? (
            'Here is what your last check found.'
          ) : (
            'Your lab is ready. Print your first check to see what your class holds.'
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
            {isDemo ? (
              <LoopTracker steps={DEMO_LOOP} subject="7A · Fractions" className={WIDE} />
            ) : (
              newest &&
              (loop ? (
                <LoopTracker steps={loop.steps} subject={subjectOf(newest)} className={WIDE} />
              ) : (
                <Skeleton className={cn('h-48', WIDE)} />
              ))
            )}
            <QuickActions
              className={cn('md:col-span-2', isDemo || newest ? 'lg:col-span-4' : 'lg:col-span-12')}
            />
            {isDemo ? (
              <>
                <TopMisconceptions testId={DEMO_TEST} className={WIDE} />
                <Suspense fallback={<Skeleton className="h-80 lg:col-span-4" />}>
                  <RecheckChart
                    testId={DEMO_TEST}
                    subject="7A · Fractions"
                    className="lg:col-span-4"
                  />
                </Suspense>
              </>
            ) : (
              newest && (
                <>
                  <TopMisconceptions
                    testId={newest.id}
                    className={loop?.proved ? WIDE : 'md:col-span-2 lg:col-span-12'}
                  />
                  {loop?.proved && (
                    <Suspense fallback={<Skeleton className="h-80 md:col-span-2 lg:col-span-4" />}>
                      <RecheckChart
                        testId={loop.proved.id}
                        subject={subjectOf(loop.proved)}
                        className="md:col-span-2 lg:col-span-4"
                      />
                    </Suspense>
                  )}
                </>
              )
            )}
            <Suspense fallback={<Skeleton className="h-80 lg:col-span-12" />}>
              <RecentPractice className="lg:col-span-12" />
            </Suspense>
          </>
        )}
      </div>
    </div>
  )
}
