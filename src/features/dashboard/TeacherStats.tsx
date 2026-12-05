import { CalendarCheck, CircleCheck, Clock, Star } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { StatCard } from '@/components/ui/StatCard'
import type { TeacherDashboard } from '@/types'

const grid = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'

export function TeacherStats({ data }: { data?: TeacherDashboard }) {
  if (!data)
    return (
      <div className={grid}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    )
  const h = Math.floor(data.practiceMinutes / 60)
  const m = data.practiceMinutes % 60
  return (
    <div className={grid}>
      <StatCard
        label="Practice sessions"
        value={data.sessionCount}
        caption="in the classroom simulator"
        icon={<CalendarCheck />}
      />
      <StatCard
        label="Practice hours"
        value={h ? `${h} h ${m} min` : `${m} min`}
        caption="rehearsing with AI students"
        icon={<Clock />}
      />
      <StatCard
        label="Average coach score"
        value={`${data.averageScore.toFixed(1)} / 5`}
        delta={data.scoreDelta}
        caption="since your last session"
        icon={<Star />}
      />
      <StatCard
        label="Misconceptions cleared this month"
        value={data.clearedThisMonth}
        caption="student-misconceptions, from re-checks"
        icon={<CircleCheck />}
      />
    </div>
  )
}
