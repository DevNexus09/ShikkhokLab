import { CheckCircle2, CircleDot } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import type { KnowledgeStateEvent, PersonaId } from '@/types'
import { clock } from '../simulation'

const name = (p: PersonaId) => p[0].toUpperCase() + p.slice(1)

/** Who cleared which misconception during the lesson, and who still holds one. */
export function ClassOutcomes({ events }: { events: KnowledgeStateEvent[] }) {
  const cleared = events.filter((e) => e.change === 'cleared')
  const isCleared = (e: KnowledgeStateEvent) =>
    cleared.some((c) => c.personaId === e.personaId && c.misconceptionId === e.misconceptionId)
  const still = [
    ...new Map(
      events.filter((e) => !isCleared(e)).map((e) => [`${e.personaId}:${e.misconceptionId}`, e]),
    ).values(),
  ]

  return (
    <Card>
      <CardHeader
        title="What changed in the class"
        description={`${cleared.length} misconception${cleared.length === 1 ? '' : 's'} cleared`}
      />
      <ul className="space-y-3 p-4 sm:p-5">
        {cleared.map((e) => (
          <li key={`${e.personaId}-${e.misconceptionId}`} className="flex gap-3">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success-600" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-semibold text-ink">
                {name(e.personaId)} cleared <Badge tone="success">{e.misconceptionId}</Badge>
                <span className="ml-auto text-sm font-medium text-muted-600 tabular-nums">
                  {clock(e.t)}
                </span>
              </p>
              <p className="mt-0.5 text-sm text-muted-700">{e.cause}</p>
            </div>
          </li>
        ))}
        {still.map((e) => (
          <li key={`${e.personaId}-${e.misconceptionId}`} className="flex gap-3">
            <CircleDot aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning-600" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-semibold text-ink">
                {name(e.personaId)} still {e.change === 'wavering' ? 'wavering on' : 'holds'}
                <Badge tone="warning">{e.misconceptionId}</Badge>
              </p>
              <p className="mt-0.5 text-sm text-muted-700">{e.cause}</p>
            </div>
          </li>
        ))}
        {cleared.length + still.length === 0 && (
          <li className="text-muted-600">No misconceptions came up in this lesson.</li>
        )}
      </ul>
    </Card>
  )
}
