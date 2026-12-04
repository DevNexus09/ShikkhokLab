import { BookOpen, Mic } from 'lucide-react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { Misconception } from '@/types'

type MisconceptionCardProps = {
  misconception: Misconception
  /** e.g. "14 of 40" */
  countLabel: string
  value: number
  max: number
  barLabel: string
  reteachTo?: string
}

export function MisconceptionCard({
  misconception: m,
  countLabel,
  value,
  max,
  barLabel,
  reteachTo,
}: MisconceptionCardProps) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-md bg-muted-100 px-2 py-0.5 font-mono text-xs font-semibold text-muted-700">
          {m.id}
        </span>
        <span className="font-display text-lg font-bold tabular-nums">{countLabel}</span>
      </div>
      <div className="flex-1">
        <h3 className="font-semibold leading-snug">{m.title.en}</h3>
        <p lang="bn" className="mt-0.5 text-sm text-muted-600">
          {m.title.bn}
        </p>
      </div>
      <ProgressBar value={value} max={max} label={barLabel} hideLabel size="sm" tone="danger" />
      <div className="flex flex-wrap gap-2">
        <ButtonLink
          to={`/app/practise?misconception=${m.id}`}
          size="sm"
          className="flex-1"
          aria-label={`Rehearse ${m.id}: ${m.title.en}`}
        >
          <Mic aria-hidden="true" className="size-4" />
          Rehearse this
        </ButtonLink>
        {reteachTo && (
          <ButtonLink
            to={reteachTo}
            size="sm"
            variant="outline"
            className="flex-1"
            aria-label={`Reteach pack for ${m.id}`}
          >
            <BookOpen aria-hidden="true" className="size-4" />
            Reteach pack
          </ButtonLink>
        )}
      </div>
    </li>
  )
}
