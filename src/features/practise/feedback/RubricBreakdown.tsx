import { Quote } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { RubricItem } from '@/types'
import { clock } from '../simulation'
import { scoreBarTone, scoreTone } from './scoreTone'

type RubricBreakdownProps = {
  items: RubricItem[]
  /** Jumps the replay to the moment a quote was said. */
  onQuote: (t: number) => void
}

export function RubricBreakdown({ items, onQuote }: RubricBreakdownProps) {
  return (
    <Card>
      <CardHeader
        title="Rubric"
        description="Each score quotes the lesson. Tap a quote to hear it in the replay."
      />
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.key} className="space-y-2 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-semibold text-ink">{item.label}</h3>
              <Badge tone={scoreTone(item.score)} className="shrink-0 tabular-nums">
                {item.score} / 5
              </Badge>
            </div>
            <ProgressBar
              value={item.score}
              max={5}
              label={`${item.label}: ${item.score} out of 5`}
              hideLabel
              size="sm"
              tone={scoreBarTone(item.score)}
            />
            <p className="text-muted-700">{item.comment}</p>
            {item.evidence.length > 0 && (
              <ul className="space-y-1.5">
                {item.evidence.map((e) => (
                  <li key={e.t}>
                    <button
                      type="button"
                      onClick={() => onQuote(e.t)}
                      className="flex min-h-11 w-full items-start gap-2 rounded-lg bg-muted-50 px-3 py-2 text-left text-sm hover:bg-muted-100"
                    >
                      <Quote aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-600" />
                      <span className="min-w-0">
                        <span className="font-semibold text-primary-700 tabular-nums">
                          {clock(e.t)}
                        </span>{' '}
                        <span className="text-ink">“{e.quote}”</span>
                        <span className="sr-only"> (play in replay)</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Card>
  )
}
