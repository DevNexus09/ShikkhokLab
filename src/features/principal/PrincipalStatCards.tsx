import { ClipboardCheck, Clock, TrendingDown, Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatCard } from '@/components/ui/StatCard'
import type { PrincipalSummary } from '@/types'

const grid = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'

export function PrincipalStatCards({ data }: { data?: PrincipalSummary }) {
  if (!data)
    return (
      <div className={grid}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    )
  return (
    <div className={grid}>
      <StatCard
        label="Active teachers"
        value={`${data.activeTeachers} / ${data.teacherCount}`}
        caption="practised at least once this term"
        icon={<Users />}
      />
      <StatCard
        label="Practice hours per new teacher"
        value={`${data.newTeacherAvgHours} h`}
        caption={`${data.newTeacherAvgSessions} sessions on average; target ${data.targetSessions} in month one`}
        icon={<Clock />}
      />
      <StatCard
        label="Misconception reduction after reteach"
        value={`${data.averageReduction}%`}
        caption="average across re-checked classes"
        icon={<TrendingDown />}
      />
      <StatCard
        label="Re-checks completed"
        value={data.rechecksCompleted}
        caption="this term, school-wide"
        icon={<ClipboardCheck />}
      />
    </div>
  )
}
