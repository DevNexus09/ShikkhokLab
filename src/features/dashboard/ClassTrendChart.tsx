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
import { AXIS, SERIES, TOOLTIP, formatWeek, useNarrow } from '@/lib/chart'
import type { ClassTrendPoint } from '@/types'

const SECTIONS = ['7A', '7B']

export function ClassTrendChart({ trend }: { trend?: ClassTrendPoint[] }) {
  const narrow = useNarrow()
  const weeks = [...new Set(trend?.map((p) => p.week))]
  const at = (week: string, section: string) =>
    trend?.find((p) => p.week === week && p.section === section)
  const rows = weeks.map((week) => ({
    week: formatWeek(week),
    ...Object.fromEntries(SECTIONS.map((s) => [s, at(week, s)?.rate])),
  }))
  const cell = (week: string, s: string) => {
    const p = at(week, s)
    return p ? `${p.rate}% (${p.source})` : '–'
  }

  return (
    <ChartCard
      title="Class misconception trend"
      description="% of students holding at least one fractions misconception, last 6 weeks"
      loading={!trend}
      summary={SECTIONS.map((s) => {
        const pts = trend?.filter((p) => p.section === s) ?? []
        return `${s}: ${pts[0]?.rate}% six weeks ago, ${pts.at(-1)?.rate}% now.`
      }).join(' ')}
      table={{
        columns: ['Week of', ...SECTIONS],
        rows: weeks.map((w) => [formatWeek(w), ...SECTIONS.map((s) => cell(w, s))]),
      }}
      footer={
        <>
          <ChartLegend items={SECTIONS.map((s, i) => ({ key: s, label: s, color: SERIES[i] }))} />
          <p className="text-xs text-muted-600">
            Measured by the diagnostic and re-check; weeks between are exit-slip estimates.
          </p>
        </>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          accessibilityLayer={false}
          data={rows}
          margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis
            dataKey="week"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={narrow ? 1 : 0}
          />
          <YAxis
            domain={[0, 100]}
            ticks={narrow ? [0, 50, 100] : [0, 25, 50, 75, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip {...TOOLTIP} formatter={(v) => `${v}%`} />
          {SECTIONS.map((s, i) => (
            <Line
              key={s}
              dataKey={s}
              stroke={SERIES[i]}
              strokeWidth={2}
              dot={{ r: 4, strokeWidth: 2, stroke: 'white', fill: SERIES[i] }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
