import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import type { PracticeHours } from '@/types'

type ReadinessTableProps = {
  teachers?: PracticeHours[]
  targetHours: number
  targetSessions: number
}

/** Progress only: no coach scores or mistakes ever reach the principal. */
export function ReadinessTable({ teachers, targetHours, targetSessions }: ReadinessTableProps) {
  const rows = teachers?.filter((t) => t.isNewTeacher)
  const bars = (t: PracticeHours) => ({
    hours: (
      <ProgressBar
        value={Math.min(t.hours, targetHours)}
        max={targetHours}
        label={`${t.teacherName}: ${t.hours} of ${targetHours} practice hours`}
        hideLabel
        size="sm"
      />
    ),
    sessions: (
      <ProgressBar
        value={Math.min(t.sessions, targetSessions)}
        max={targetSessions}
        label={`${t.teacherName}: ${t.sessions} of ${targetSessions} sessions`}
        hideLabel
        size="sm"
        tone="info"
      />
    ),
  })

  return (
    <Card>
      <CardHeader
        title="New teacher readiness"
        description={`Practice towards the month-one target: ${targetSessions} sessions, ${targetHours} hours`}
      />
      {!rows ? (
        <Skeleton className="m-5 h-40" />
      ) : (
        <table className="w-full text-sm">
          <thead className="max-sm:sr-only">
            <tr className="border-b border-line text-left text-muted-700">
              <th scope="col" className="px-4 py-2 font-semibold sm:px-5">
                Teacher
              </th>
              <th scope="col" className="px-4 py-2 font-semibold">
                Practice hours
              </th>
              <th scope="col" className="px-4 py-2 font-semibold sm:pr-5">
                Sessions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const b = bars(t)
              return (
                <tr
                  key={t.teacherId}
                  className="border-b border-line last:border-0 max-sm:grid max-sm:gap-2 max-sm:px-4 max-sm:py-3"
                >
                  <th scope="row" className="text-left font-semibold sm:px-5 sm:py-3">
                    {t.teacherName}
                  </th>
                  <td className="sm:w-1/3 sm:px-4 sm:py-3">
                    <span className="mb-1 flex justify-between text-xs text-muted-700">
                      <span className="sm:hidden">Practice hours</span>
                      <span className="tabular-nums">
                        {t.hours} / {targetHours} h
                      </span>
                    </span>
                    {b.hours}
                  </td>
                  <td className="sm:w-1/3 sm:py-3 sm:pr-5 sm:pl-4">
                    <span className="mb-1 flex justify-between text-xs text-muted-700">
                      <span className="sm:hidden">Sessions</span>
                      <span className="tabular-nums">
                        {t.sessions} / {targetSessions}
                      </span>
                    </span>
                    {b.sessions}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </Card>
  )
}
