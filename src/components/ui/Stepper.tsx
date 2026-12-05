import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

type StepperProps = { steps: string[]; current: number; label?: string; className?: string }

export function Stepper({ steps, current, label = 'Progress', className }: StepperProps) {
  return (
    <nav aria-label={label} className={className}>
      {/* Mobile: compact summary + segmented bar */}
      <div className="sm:hidden">
        <p className="text-sm">
          <span className="font-semibold text-primary-700">
            Step {current + 1} of {steps.length}
          </span>
          <span className="text-muted-600"> · {steps[current]}</span>
        </p>
        <div aria-hidden="true" className="mt-2 flex gap-1">
          {steps.map((step, i) => (
            <span
              key={step}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                i <= current ? 'bg-primary-600' : 'bg-muted-200',
              )}
            />
          ))}
        </div>
      </div>

      <ol className="hidden items-center sm:flex">
        {steps.map((step, i) => {
          const done = i < current
          const isCurrent = i === current
          return (
            <li
              key={step}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex min-w-0 flex-1 items-center gap-2 last:flex-none"
            >
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                  done && 'bg-primary-600 text-white',
                  isCurrent && 'bg-white text-primary-700 ring-2 ring-primary-600',
                  !done && !isCurrent && 'bg-muted-100 text-muted-600',
                )}
              >
                {done ? <Check aria-hidden="true" className="size-4" /> : i + 1}
              </span>
              <span
                className={cn(
                  'text-sm leading-tight font-medium',
                  isCurrent ? 'text-ink' : 'text-muted-600',
                )}
              >
                {step}
                {done && <span className="sr-only"> (completed)</span>}
              </span>
              {i < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mx-2 h-0.5 min-w-4 flex-1 rounded-full',
                    done ? 'bg-primary-600' : 'bg-line',
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
