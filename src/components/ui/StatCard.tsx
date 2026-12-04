import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Card } from './Card'

type StatCardProps = {
  label: string
  value: ReactNode
  delta?: number
  unit?: string
  caption?: string
  /** For counts like "students with a misconception", where going down is good. */
  lowerIsBetter?: boolean
  icon?: ReactNode
  sparkline?: ReactNode
  className?: string
}

export function StatCard({
  label,
  value,
  delta,
  unit = '',
  caption,
  lowerIsBetter,
  icon,
  sparkline,
  className,
}: StatCardProps) {
  const good = delta === undefined || delta === 0 ? null : lowerIsBetter ? delta < 0 : delta > 0
  const Arrow = !delta ? Minus : delta > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <Card className={cn('flex flex-col gap-3 p-4 sm:p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-600">{label}</p>
        {icon && <span className="text-primary-700 [&_svg]:size-5">{icon}</span>}
      </div>
      <div className="flex items-end justify-between gap-3">
        <p className="font-display text-3xl font-bold tracking-tight text-ink tabular-nums">
          {value}
        </p>
        {sparkline && (
          <div className="h-10 w-24 shrink-0" aria-hidden="true">
            {sparkline}
          </div>
        )}
      </div>
      {(delta !== undefined || caption) && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
          {delta !== undefined && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-semibold tabular-nums',
                good === null ? 'text-muted-600' : good ? 'text-success-700' : 'text-danger-700',
              )}
            >
              <Arrow aria-hidden="true" className="size-4" />
              <span className="sr-only">{delta > 0 ? 'Up' : delta < 0 ? 'Down' : 'No change'}</span>
              {delta > 0 ? '+' : delta < 0 ? '−' : ''}
              {Math.abs(delta)}
              {unit}
            </span>
          )}
          {caption && <span className="text-muted-600">{caption}</span>}
        </p>
      )}
    </Card>
  )
}
