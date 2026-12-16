import { Card, CardHeader } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { Tooltip } from '@/components/ui/Tooltip'
import { BLUE_RAMP, rampStep } from '@/lib/chart'
import { cn } from '@/lib/cn'
import type { SectionTopicRate, Topic } from '@/types'

const TOPICS: [Topic, string][] = [
  ['fractions', 'Fractions'],
  ['decimals', 'Decimals'],
  ['ratio', 'Ratio'],
]

/** Rows = sections, columns = topics. Below md it becomes a list grouped by section. */
export function MisconceptionHeatmap({ rates }: { rates?: SectionTopicRate[] }) {
  const sections = [...new Set(rates?.map((r) => r.sectionId))]
  const values = rates?.map((r) => r.rate) ?? [0]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const nameOf = (s: string) => rates?.find((r) => r.sectionId === s)?.sectionName ?? s
  const rate = (s: string, t: Topic) => rates?.find((r) => r.sectionId === s && r.topic === t)?.rate

  // Mobile cards already label each value, so they skip the hover tooltip (it would hang off-screen).
  function cell(s: string, t: Topic, label: string, tip = true) {
    const v = rate(s, t)
    if (v === undefined) return <span className="text-sm text-muted-500">Not assessed</span>
    const { fill, dark } = rampStep(v, min, max)
    const swatch = (
      <span
        className={cn(
          'flex min-h-11 w-full items-center justify-center rounded-md font-semibold tabular-nums',
          dark ? 'text-white' : 'text-ink',
        )}
        style={{ background: fill }}
      >
        {v}%
      </span>
    )
    return tip ? (
      <Tooltip
        className="flex w-full"
        content={`Class ${nameOf(s)}, ${label}: ${v}% of students hold at least one misconception`}
      >
        {swatch}
      </Tooltip>
    ) : (
      swatch
    )
  }

  return (
    <Card>
      <CardHeader
        title="Misconception rate by section and topic"
        description="% of students holding at least one misconception, from the latest diagnostic"
      />
      <div className="space-y-4 p-4 sm:p-5">
        {!rates ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <>
            <table className="hidden w-full border-separate border-spacing-1 md:table">
              <caption className="sr-only">Misconception rate by class section and topic</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-20 text-left text-sm font-semibold text-muted-700">
                    Section
                  </th>
                  {TOPICS.map(([t, label]) => (
                    <th key={t} scope="col" className="text-sm font-semibold text-muted-700">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s}>
                    <th scope="row" className="text-left font-semibold">
                      {nameOf(s)}
                    </th>
                    {TOPICS.map(([t, label]) => (
                      <td key={t} className="text-center">
                        {cell(s, t, label)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="space-y-3 md:hidden">
              {sections.map((s) => (
                <li key={s} className="rounded-lg border border-line p-3">
                  <h3 className="font-semibold">Class {nameOf(s)}</h3>
                  <dl className="mt-2 grid grid-cols-3 gap-2">
                    {TOPICS.map(([t, label]) => (
                      <div key={t} className="space-y-1">
                        <dt className="text-xs text-muted-600">{label}</dt>
                        <dd>{cell(s, t, label, false)}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2 text-xs text-muted-700" aria-hidden="true">
              <span className="tabular-nums">{min}%</span>
              <span
                className="h-2 w-40 rounded-full"
                style={{ background: `linear-gradient(to right, ${BLUE_RAMP.join(', ')})` }}
              />
              <span className="tabular-nums">{max}%</span>
              <span>· darker = more students affected</span>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}
