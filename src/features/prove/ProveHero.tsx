import { ArrowRight, Globe2, TrendingDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { MathText } from '@/features/check/MathText'
import type { Misconception, ReCheckResult } from '@/types'
import { percentDrop } from './format'

/** Counts from `from` down to `to`; jumps straight there when the user prefers reduced motion. */
function useCountTo(from: number, to: number, ms = 1400) {
  const [n, setN] = useState(from)
  useEffect(() => {
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = duration ? Math.min(1, (now - start) / duration) : 1
      setN(Math.round(from + (to - from) * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [from, to, ms])
  return n
}

type ProveHeroProps = { result: ReCheckResult; misconception: Misconception }

export function ProveHero({ result, misconception }: ProveHeroProps) {
  const after = useCountTo(result.before, result.after)
  const drop = percentDrop(result.before, result.after)
  // "Which is bigger, 1/6 or 1/8?" reads well as "1/8 > 1/6"; other mistakes go by their name.
  const comparison =
    misconception.exampleItem.includes('bigger') &&
    /^[\d./]+$/.test(misconception.exampleWrongAnswer)
  const belief = comparison
    ? `${misconception.exampleWrongAnswer} > ${misconception.exampleCorrectAnswer}`
    : misconception.title.en

  return (
    <Card className="overflow-hidden">
      <div className="space-y-5 bg-primary-50 p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          {result.after < result.before && (
            <Badge tone="success" icon={<TrendingDown />}>
              {drop}% fewer students
            </Badge>
          )}
          <Badge tone="info" icon={<Globe2 />}>
            SDG 4.1 · Measured learning gain
          </Badge>
        </div>

        <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
          <MathText text={belief} variant="inline" />: {result.before}{' '}
          {result.after < result.before ? 'students down to' : 'students before, now'}{' '}
          {result.after}
        </h2>
        <p className="sr-only">
          {misconception.id}, {misconception.title.en}: held by {result.before} students before
          reteaching and {result.after} after
          {result.after < result.before && `, a ${drop}% reduction`}.
        </p>

        <div aria-hidden="true" className="flex items-center gap-4 sm:gap-8">
          <div>
            <p className="font-display text-6xl font-bold text-danger-600 tabular-nums sm:text-8xl">
              {result.before}
            </p>
            <p className="text-sm text-muted-700">Before</p>
          </div>
          <ArrowRight className="size-8 shrink-0 text-muted-600 sm:size-12" />
          <div>
            <p className="font-display text-6xl font-bold text-primary-700 tabular-nums sm:text-8xl">
              {after}
            </p>
            <p className="text-sm text-muted-700">After</p>
          </div>
        </div>

        <p className="text-sm text-muted-700">
          <span className="font-semibold text-ink">{misconception.id}</span>{' '}
          {misconception.title.en}
        </p>
      </div>
    </Card>
  )
}
