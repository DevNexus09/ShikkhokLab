import { Send } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { cn } from '@/lib/cn'
import type { RubricItem, RubricScores } from '@/types'

const SCALE = ['1', '2', '3', '4', '5'] as const

type RubricScorePanelProps = {
  items: RubricItem[]
  scores: Partial<RubricScores>
  onScore: (key: RubricItem['key'], score: RubricItem['score']) => void
  onSubmit: () => void
  submitting: boolean
  reviewed: boolean
}

export function RubricScorePanel({
  items,
  scores,
  onScore,
  onSubmit,
  submitting,
  reviewed,
}: RubricScorePanelProps) {
  const missing = items.filter((i) => !scores[i.key]).length
  const differ = items.filter((i) => scores[i.key] && scores[i.key] !== i.score).length

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-600">
        Score each area from 1 to 5. The coach's score is marked; where yours differs it is
        highlighted.
      </p>
      <ul className="space-y-3">
        {items.map((item) => {
          const mine = scores[item.key]
          const diff = mine ? mine - item.score : 0
          return (
            <li
              key={item.key}
              className={cn(
                'rounded-xl border p-3',
                diff ? 'border-warning-500 bg-warning-50' : 'border-line',
              )}
            >
              <SegmentedControl
                label={item.label}
                value={mine ? String(mine) : ''}
                onChange={(v) => onScore(item.key, Number(v) as RubricItem['score'])}
                options={SCALE.map((n) => ({
                  value: n,
                  label: (
                    <span className="flex flex-col items-center leading-tight">
                      {n}
                      {Number(n) === item.score && (
                        <span className="text-[0.65rem] font-medium text-muted-600">coach</span>
                      )}
                    </span>
                  ),
                }))}
              />
              <p className="mt-1.5 text-xs text-muted-700" aria-live="polite">
                Coach: {item.score}
                {mine ? ` · You: ${mine}` : ''}
                {diff !== 0 && (
                  <strong className="text-warning-700">
                    {' '}
                    ({diff > 0 ? '+' : ''}
                    {diff}, you differ)
                  </strong>
                )}
              </p>
            </li>
          )
        })}
      </ul>
      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-sm text-muted-700">
          {missing
            ? `${missing} of ${items.length} areas still to score.`
            : differ
              ? `You differ from the coach on ${differ} of ${items.length} areas.`
              : 'You agree with the coach on every area.'}
        </p>
        <Button
          size="lg"
          iconLeft={<Send />}
          className="w-full"
          disabled={missing > 0 || submitting}
          onClick={onSubmit}
        >
          {submitting ? 'Sending…' : reviewed ? 'Update review' : 'Submit review'}
        </Button>
      </div>
    </div>
  )
}
