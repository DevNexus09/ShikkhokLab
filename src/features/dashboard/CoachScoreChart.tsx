import { useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartCard } from '@/components/ui/ChartCard'
import { ChartLegend } from '@/components/ui/ChartLegend'
import { AXIS, SERIES, TOOLTIP, formatWeek } from '@/lib/chart'
import type { TeacherDashboard } from '@/types'

/** One line per rubric item; the legend below toggles lines. */
export function CoachScoreChart({ data }: { data?: TeacherDashboard }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const toggle = (key: string) =>
    setHidden((h) => {
      const next = new Set(h)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const rubric = data?.rubric ?? []
  const rows = data?.rubricBySession.map((s) => ({
    name: `${s.session} · ${formatWeek(s.date)}`,
    short: s.session,
    ...s.scores,
  }))
  const items = rubric.map((r, i) => ({ key: r.key, label: r.label, color: SERIES[i] }))

  return (
    <ChartCard
      title="Coach score over sessions"
      description="Each rubric item, scored 1 to 5 by the coach"
      loading={!data}
      summary={rubric
        .map(
          (r) =>
            `${r.label}: ${data?.rubricBySession.map((s) => s.scores[r.key]).join(', ')} across sessions 1 to ${data?.rubricBySession.length}.`,
        )
        .join(' ')}
      table={
        data && {
          columns: ['Rubric item', ...data.rubricBySession.map((s) => s.session)],
          rows: rubric.map((r) => [r.label, ...data.rubricBySession.map((s) => s.scores[r.key])]),
        }
      }
      footer={<ChartLegend items={items} hidden={hidden} onToggle={toggle} />}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          accessibilityLayer={false}
          data={rows}
          margin={{ top: 8, right: 12, left: -28, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis dataKey="short" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis
            domain={[1, 5]}
            ticks={[1, 2, 3, 4, 5]}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip {...TOOLTIP} labelFormatter={(_, p) => p[0]?.payload?.name ?? ''} />
          {items.map((it) => (
            <Line
              key={it.key}
              dataKey={it.key}
              name={it.label}
              hide={hidden.has(it.key)}
              stroke={it.color}
              strokeWidth={2}
              dot={{ r: 4, strokeWidth: 2, stroke: 'white', fill: it.color }}
              activeDot={{ r: 5, strokeWidth: 2, stroke: 'white' }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
