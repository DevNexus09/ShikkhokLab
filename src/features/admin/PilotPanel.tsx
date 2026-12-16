import { Badge } from '@/components/ui/Badge'
import { Card, CardBody, CardHeader } from '@/components/ui/Card'
import type { PilotSchool } from '@/types'
import { usd } from './format'

const LOOP_TARGET = 0.7 // the plan's gate for general release

const percent = (n: number) => `${Math.round(n * 100)}%`

export function PilotPanel({ schools }: { schools: PilotSchool[] }) {
  const teachers = schools.reduce((sum, s) => sum + s.teachers, 0)
  const looped = teachers && schools.reduce((sum, s) => sum + s.finishedALoop, 0) / teachers
  if (schools.length === 0)
    return <p className="text-muted-600">No school yet. The sample school is not counted.</p>
  return (
    <div className="space-y-4">
      <p className="flex flex-wrap items-center gap-2">
        <strong>{percent(looped)}</strong> of {teachers} teachers have finished a full loop.
        <Badge tone={looped >= LOOP_TARGET ? 'success' : 'warning'}>
          Target {percent(LOOP_TARGET)}
        </Badge>
      </p>
      {schools.map((s) => (
        <Card key={s.id}>
          <CardHeader
            title={s.name}
            description={s.teachers === 1 ? '1 teacher' : `${s.teachers} teachers`}
          />
          <CardBody>
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-5">
              <Figure label="Active this week" value={`${s.activeThisWeek} of ${s.teachers}`} />
              <Figure label="Finished a loop" value={`${s.finishedALoop} of ${s.teachers}`} />
              <Figure label="Misconceptions cleared" value={String(s.misconceptionsCleared)} />
              <Figure label="New teachers, 30 days" value={`${s.newTeacherMinutes} min`} />
              <Figure label="AI per teacher, 30 days" value={usd(s.aiUsdPerTeacher)} />
            </dl>
          </CardBody>
        </Card>
      ))}
      <p className="text-sm text-muted-600">
        Active: made a test, added photos or rehearsed in the last 7 days. Full loop: one test read,
        rehearsed, with a reteach pack and re-check results. Cleared: holders before the re-check
        minus holders after it.
      </p>
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-600">{label}</dt>
      <dd className="font-display text-xl font-semibold">{value}</dd>
    </div>
  )
}
