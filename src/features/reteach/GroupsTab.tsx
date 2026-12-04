import { Info } from 'lucide-react'
import type { StudentGroup } from '@/types'
import { GroupCard } from './GroupCard'

type GroupsTabProps = {
  groups: StudentGroup[]
  onMove: (studentId: string, toGroupId: string) => void
}

export function GroupsTab({ groups, onMove }: GroupsTabProps) {
  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg bg-info-50 px-3 py-2 text-sm text-info-700">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          A student with several misconceptions is placed in the earliest one in topic order.
          <span className="hidden md:pointer-fine:inline"> Drag a student to move them.</span>
        </span>
      </p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <GroupCard
            key={g.id}
            group={g}
            others={groups.filter((o) => o.id !== g.id)}
            onMove={onMove}
          />
        ))}
      </div>
    </div>
  )
}
