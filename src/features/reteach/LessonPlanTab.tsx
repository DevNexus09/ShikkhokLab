import { Package, Users } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import type { LessonPlanStep, StudentGroup } from '@/types'
import { groupLabel } from './groupLabel'

const TOTAL_MIN = 40
const barTones = [
  'bg-accent-400',
  'bg-primary-600',
  'bg-info-500',
  'bg-warning-500',
  'bg-muted-400',
]

type LessonPlanTabProps = {
  steps: LessonPlanStep[]
  groups: StudentGroup[]
  editing: boolean
  onChange: (steps: LessonPlanStep[]) => void
}

export function LessonPlanTab({ steps, groups, editing, onChange }: LessonPlanTabProps) {
  const update = (i: number, patch: Partial<LessonPlanStep>) =>
    onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))

  return (
    <div className="space-y-6">
      <div aria-hidden="true">
        <div className="flex h-3 overflow-hidden rounded-full">
          {steps.map((s, i) => (
            <div
              key={s.id}
              className={barTones[i % barTones.length]}
              style={{ width: `${((s.endMin - s.startMin) / TOTAL_MIN) * 100}%` }}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted-600">
          <span>0 min</span>
          <span>{TOTAL_MIN} min</span>
        </div>
      </div>

      <ol className="space-y-4">
        {steps.map((step, i) => (
          <li key={step.id} className="grid gap-3 sm:grid-cols-[5.5rem_1fr]">
            <div className="flex items-center gap-2 sm:flex-col sm:items-start">
              <span className={`size-3 rounded-full ${barTones[i % barTones.length]}`} />
              <span className="font-display font-semibold text-ink tabular-nums">
                {step.startMin}–{step.endMin} min
              </span>
            </div>
            <Card className="space-y-3 p-4 sm:p-5">
              {editing ? (
                <Input
                  label="Step title"
                  hideLabel
                  value={step.title}
                  onChange={(e) => update(i, { title: e.target.value })}
                  className="font-semibold"
                />
              ) : (
                <h3 className="text-lg font-semibold">{step.title}</h3>
              )}

              <div className="rounded-lg bg-primary-50 px-3 py-2 text-sm">
                <span className="font-semibold text-primary-800">Teaching move: </span>
                {editing ? (
                  <Textarea
                    label="Teaching move"
                    hideLabel
                    rows={2}
                    value={step.move}
                    onChange={(e) => update(i, { move: e.target.value })}
                  />
                ) : (
                  step.move
                )}
              </div>

              {editing ? (
                <Textarea
                  label="What happens"
                  rows={3}
                  value={step.description}
                  onChange={(e) => update(i, { description: e.target.value })}
                />
              ) : (
                <p className="text-sm text-ink">{step.description}</p>
              )}
              {step.teacherSays && (
                <p className="border-l-4 border-accent-400 pl-3 text-sm text-muted-700 italic">
                  {step.teacherSays}
                </p>
              )}

              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-600 uppercase">
                  <Users aria-hidden="true" className="size-3.5" /> Who does what
                </h4>
                <ul className="mt-2 space-y-2">
                  {step.tasks.map((t, k) => (
                    <li key={k} className="grid gap-1 text-sm sm:grid-cols-[10rem_1fr] sm:gap-3">
                      <span className="font-semibold text-ink">
                        {groupLabel(groups, t.groupId)}
                      </span>
                      {editing ? (
                        <Input
                          label={`Task for ${groupLabel(groups, t.groupId)}`}
                          hideLabel
                          value={t.task}
                          onChange={(e) =>
                            update(i, {
                              tasks: step.tasks.map((x, j) =>
                                j === k ? { ...x, task: e.target.value } : x,
                              ),
                            })
                          }
                        />
                      ) : (
                        <span className="text-muted-700">{t.task}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              {step.materials.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <Package aria-hidden="true" className="size-4 text-muted-600" />
                  <span className="sr-only">Materials:</span>
                  {step.materials.map((m) => (
                    <Badge key={m}>{m}</Badge>
                  ))}
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>
    </div>
  )
}
