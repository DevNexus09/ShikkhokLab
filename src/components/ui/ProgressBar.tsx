import { useId } from 'react'
import { cn } from '@/lib/cn'

const tones = {
  primary: 'bg-primary-600',
  accent: 'bg-accent-500',
  danger: 'bg-danger-500',
  success: 'bg-success-500',
  info: 'bg-info-500',
}

type ProgressBarProps = {
  value: number
  max?: number
  label: string
  hideLabel?: boolean
  showValue?: boolean
  tone?: keyof typeof tones
  size?: 'sm' | 'md'
  className?: string
}

export function ProgressBar({
  value,
  max = 100,
  label,
  hideLabel,
  showValue,
  tone = 'primary',
  size = 'md',
  className,
}: ProgressBarProps) {
  const id = useId()
  const pct = Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div className={className}>
      {!(hideLabel && !showValue) && (
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
          <span id={id} className={cn('font-medium text-ink', hideLabel && 'sr-only')}>
            {label}
          </span>
          {showValue && (
            <span className="font-semibold text-muted-700 tabular-nums">{Math.round(pct)}%</span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-labelledby={hideLabel && !showValue ? undefined : id}
        aria-label={hideLabel && !showValue ? label : undefined}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        className={cn(
          'overflow-hidden rounded-full bg-muted-100',
          size === 'sm' ? 'h-1.5' : 'h-2.5',
        )}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-500', tones[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}
