import { GripVertical, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import { getStudent } from '@/services/api'
import type { StudentGroup } from '@/types'

type GroupCardProps = {
  group: StudentGroup
  others: StudentGroup[]
  onMove: (studentId: string, toGroupId: string) => void
}

const DRAG_TYPE = 'text/plain'

export function GroupCard({ group, others, onMove }: GroupCardProps) {
  const [over, setOver] = useState(false)
  const secure = group.misconceptionId === null

  return (
    <Card
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const id = e.dataTransfer.getData(DRAG_TYPE)
        if (id && !group.studentIds.includes(id)) onMove(id, group.id)
      }}
      className={cn(
        'flex flex-col transition-shadow',
        over && 'ring-2 ring-primary-500',
        secure && 'border-success-500/40',
      )}
    >
      <CardHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {secure && <ShieldCheck aria-hidden="true" className="size-4 text-success-700" />}
            {group.name}
            {group.misconceptionId && <Badge tone="accent">{group.misconceptionId}</Badge>}
          </span>
        }
        description={group.focus}
        action={
          <Badge tone={secure ? 'success' : 'neutral'}>
            {group.studentIds.length} {group.studentIds.length === 1 ? 'student' : 'students'}
          </Badge>
        }
      />
      <CardBody className="flex flex-1 flex-col gap-4">
        <div>
          <h4 className="text-xs font-semibold tracking-wide text-muted-600 uppercase">
            Clearing move
          </h4>
          <p className="mt-1 text-sm text-ink">{group.activity}</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2" aria-label={`Students in ${group.name}`}>
          {group.studentIds.length === 0 && (
            <li className="text-sm text-muted-600">Drop a student here.</li>
          )}
          {group.studentIds.map((id) => {
            const student = getStudent(id)
            const name = student?.name ?? id
            return (
              <li
                key={id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(DRAG_TYPE, id)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                className="flex min-h-11 min-w-0 items-center gap-1 rounded-lg border border-line bg-surface pl-2 text-sm md:min-h-9 md:pointer-fine:cursor-grab md:pointer-fine:pr-2.5"
              >
                <GripVertical
                  aria-hidden="true"
                  className="hidden size-3.5 shrink-0 text-muted-500 md:pointer-fine:block"
                />
                <span className="min-w-0 flex-1 truncate">{name}</span>
                {student && (
                  <span className="shrink-0 text-xs text-muted-600">#{student.roll}</span>
                )}
                <select
                  aria-label={`Move ${name} to another group`}
                  value=""
                  onChange={(e) => onMove(id, e.target.value)}
                  className="ml-1 min-h-11 shrink-0 cursor-pointer rounded-r-lg border-l border-line bg-white px-2 text-xs font-semibold text-primary-700 md:pointer-fine:sr-only md:pointer-fine:focus:not-sr-only"
                >
                  <option value="" disabled>
                    Move to…
                  </option>
                  {others.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </li>
            )
          })}
        </ul>
      </CardBody>
    </Card>
  )
}
