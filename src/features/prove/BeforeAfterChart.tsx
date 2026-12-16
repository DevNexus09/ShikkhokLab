import { useSyncExternalStore } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { Card, CardHeader } from '@/components/ui/Card'
import type { ReCheckResult } from '@/types'

const mobile = matchMedia('(max-width: 639px)')
const subscribe = (cb: () => void) => {
  mobile.addEventListener('change', cb)
  return () => mobile.removeEventListener('change', cb)
}

/** Grouped before/after bars; horizontal bars on mobile so labels fit. */
export function BeforeAfterChart({ results }: { results: ReCheckResult[] }) {
  const horizontal = useSyncExternalStore(subscribe, () => mobile.matches)
  const rows = results.map((r) => ({ id: r.misconceptionId, Before: r.before, After: r.after }))
  const tick = { fontSize: 12 }

  return (
    <Card>
      <CardHeader
        title="Before and after, by misconception"
        description="Students holding each misconception"
      />
      <figure className="p-4 sm:p-5">
        <div className={horizontal ? 'h-80' : 'h-72'} aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              // The figcaption carries the data; a focusable chart inside aria-hidden traps keyboard users.
              accessibilityLayer={false}
              data={rows}
              layout={horizontal ? 'vertical' : 'horizontal'}
              margin={{ top: 4, right: 8, left: horizontal ? -8 : -20, bottom: 0 }}
            >
              <CartesianGrid
                horizontal={!horizontal}
                vertical={horizontal}
                stroke="var(--color-line)"
              />
              {horizontal ? (
                <>
                  <XAxis type="number" allowDecimals={false} tick={tick} tickLine={false} />
                  <YAxis type="category" dataKey="id" tick={tick} tickLine={false} width={56} />
                </>
              ) : (
                <>
                  <XAxis dataKey="id" tick={tick} tickLine={false} />
                  <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
                </>
              )}
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Before" fill="var(--color-danger-500)" radius={3} />
              <Bar dataKey="After" fill="var(--color-primary-600)" radius={3} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <figcaption className="sr-only">
          {rows.map((r) => `${r.id}: ${r.Before} before, ${r.After} after.`).join(' ')}
        </figcaption>
      </figure>
    </Card>
  )
}
