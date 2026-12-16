import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartCard } from '@/components/ui/ChartCard'
import { AXIS, SERIES, TOOLTIP, formatMonth, useNarrow } from '@/lib/chart'
import type { MonthlyTrend } from '@/types'

export function SchoolTrendChart({ trend }: { trend?: MonthlyTrend[] }) {
  const narrow = useNarrow()
  const rows = trend?.map((m) => ({ month: formatMonth(m.month), rate: m.misconceptionRate }))
  const first = rows?.[0]
  const last = rows?.at(-1)

  return (
    <ChartCard
      title="School-wide misconception rate"
      description="% of students holding at least one misconception, last 6 months"
      loading={!rows}
      summary={`Fell from ${first?.rate}% in ${first?.month} to ${last?.rate}% in ${last?.month}.`}
      table={rows && { columns: ['Month', 'Rate'], rows: rows.map((r) => [r.month, `${r.rate}%`]) }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          accessibilityLayer={false}
          data={rows}
          margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
        >
          <defs>
            <linearGradient id="school-trend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.25} />
              <stop offset="100%" stopColor={SERIES[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          <XAxis
            dataKey="month"
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            interval={narrow ? 1 : 0}
          />
          <YAxis
            domain={[0, 60]}
            ticks={narrow ? [0, 30, 60] : [0, 20, 40, 60]}
            tickFormatter={(v: number) => `${v}%`}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip {...TOOLTIP} formatter={(v) => [`${v}%`, 'Misconception rate']} />
          <Area
            dataKey="rate"
            stroke={SERIES[0]}
            strokeWidth={2}
            fill="url(#school-trend)"
            dot={{ r: 4, strokeWidth: 2, stroke: 'white', fill: SERIES[0] }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}
