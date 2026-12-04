import { useState } from 'react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { MovementStatus, StudentMovement } from '@/types'

const meta: Record<
  MovementStatus,
  { label: string; before: string; after: string; tone: BadgeTone }
> = {
  cleared: { label: 'Cleared', before: 'Held', after: 'Cleared', tone: 'success' },
  still: { label: 'Still held', before: 'Held', after: 'Still held', tone: 'danger' },
  new: { label: 'New', before: 'Not held', after: 'Held', tone: 'warning' },
}

type Filter = MovementStatus | 'all'

const Status = ({ s }: { s: MovementStatus }) => (
  <Badge tone={meta[s].tone} dot>
    {meta[s].label}
  </Badge>
)

export function MovementList({ movements }: { movements: StudentMovement[] }) {
  const [filter, setFilter] = useState<Filter>('all')
  const rows = movements.filter((m) => filter === 'all' || m.status === filter)
  const count = (s: MovementStatus) => movements.filter((m) => m.status === s).length

  return (
    <Card>
      <CardHeader
        title="Student movement"
        description="Each student's status on each re-checked misconception, before vs after"
      />
      <div className="space-y-4 p-4 sm:p-5">
        <SegmentedControl<Filter>
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All (${movements.length})` },
            { value: 'cleared', label: `Cleared (${count('cleared')})` },
            { value: 'still', label: `Still held (${count('still')})` },
            { value: 'new', label: `New (${count('new')})` },
          ]}
        />

        <div className="hidden overflow-hidden rounded-lg border border-line md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-muted-50 text-xs font-semibold tracking-wide text-muted-700 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Student
                </th>
                <th scope="col" className="px-4 py-3">
                  Misconception
                </th>
                <th scope="col" className="px-4 py-3">
                  Before
                </th>
                <th scope="col" className="px-4 py-3">
                  After
                </th>
                <th scope="col" className="px-4 py-3">
                  Movement
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((m) => (
                <tr key={`${m.student.id}-${m.misconceptionId}`}>
                  <th scope="row" className="px-4 py-3 font-medium">
                    {m.student.name}
                    <span className="ml-2 text-muted-600 tabular-nums">Roll {m.student.roll}</span>
                  </th>
                  <td className="px-4 py-3">{m.misconceptionId}</td>
                  <td className="px-4 py-3">{meta[m.status].before}</td>
                  <td className="px-4 py-3">{meta[m.status].after}</td>
                  <td className="px-4 py-3">
                    <Status s={m.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="space-y-2 md:hidden">
          {rows.map((m) => (
            <li
              key={`${m.student.id}-${m.misconceptionId}`}
              className="rounded-lg border border-line bg-white p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-medium">
                  {m.student.name}
                  <span className="block text-sm font-normal text-muted-600">
                    Roll {m.student.roll} · {m.misconceptionId}
                  </span>
                </p>
                <Status s={m.status} />
              </div>
              <p className="mt-2 text-sm text-muted-700">
                {meta[m.status].before} → {meta[m.status].after}
              </p>
            </li>
          ))}
        </ul>

        {rows.length === 0 && <p className="text-sm text-muted-600">No students in this group.</p>}
      </div>
    </Card>
  )
}
