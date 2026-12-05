import type { ReactNode } from 'react'
import { Card, CardHeader } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatMonth } from '@/lib/chart'
import type { PrincipalSummary } from '@/types'

function Kpi({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-muted-700">{label}</p>
        <p className="font-display text-xl font-bold tabular-nums">{value}</p>
      </div>
      {children}
    </div>
  )
}

export function SdgPanel({ data }: { data?: PrincipalSummary }) {
  return (
    <Card>
      <CardHeader
        title="SDG 4 indicators"
        description="Quality Education: how this school is tracking"
      />
      {!data ? (
        <Skeleton className="m-5 h-48" />
      ) : (
        <div className="grid gap-6 p-4 sm:p-5 md:grid-cols-2">
          <section aria-labelledby="sdg-4c" className="space-y-4">
            <h3 id="sdg-4c" className="font-semibold">
              <span className="mr-2 rounded bg-primary-50 px-1.5 py-0.5 text-sm text-primary-800">
                4.c
              </span>
              Trained teachers
            </h3>
            <Kpi label="Practice hours per new teacher" value={`${data.newTeacherAvgHours} h`}>
              <ProgressBar
                value={Math.min(data.newTeacherAvgHours, data.targetHours)}
                max={data.targetHours}
                label={`Practice hours per new teacher, target ${data.targetHours}`}
                hideLabel
                size="sm"
              />
            </Kpi>
            <Kpi
              label={`Teachers trained (${data.targetSessions}+ sessions)`}
              value={`${data.trainedShare}%`}
            >
              <ProgressBar
                value={data.trainedShare}
                label="Share of teachers trained"
                hideLabel
                size="sm"
              />
            </Kpi>
          </section>
          <section aria-labelledby="sdg-41" className="space-y-4">
            <h3 id="sdg-41" className="font-semibold">
              <span className="mr-2 rounded bg-primary-50 px-1.5 py-0.5 text-sm text-primary-800">
                4.1
              </span>
              Learning outcomes
            </h3>
            <Kpi
              label={`Students with a misconception, ${formatMonth(data.ratesBefore.month)}`}
              value={`${data.ratesBefore.rate}%`}
            >
              <ProgressBar
                value={data.ratesBefore.rate}
                label="Before"
                hideLabel
                size="sm"
                tone="accent"
              />
            </Kpi>
            <Kpi
              label={`Students with a misconception, ${formatMonth(data.ratesAfter.month)}`}
              value={`${data.ratesAfter.rate}%`}
            >
              <ProgressBar value={data.ratesAfter.rate} label="After" hideLabel size="sm" />
            </Kpi>
          </section>
        </div>
      )}
    </Card>
  )
}
