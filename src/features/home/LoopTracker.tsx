import { Check, ChevronRight, CircleDashed, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { cn } from '@/lib/cn'
import type { LoopStatus, LoopStep } from './useLoop'

const STATUS: Record<
  LoopStatus,
  { text: string; tone: BadgeTone; icon: typeof Check; dot: string }
> = {
  done: { text: 'Done', tone: 'success', icon: Check, dot: 'bg-primary-600 text-white' },
  active: {
    text: 'In progress',
    tone: 'accent',
    icon: LoaderCircle,
    dot: 'bg-accent-500 text-ink',
  },
  todo: {
    text: 'To do',
    tone: 'neutral',
    icon: CircleDashed,
    dot: 'bg-muted-100 text-muted-600',
  },
}

type LoopTrackerProps = { steps: LoopStep[]; subject: string; className?: string }

export function LoopTracker({ steps, subject, className }: LoopTrackerProps) {
  return (
    <Card className={className}>
      <CardHeader title="Your loop this week" description={subject} />
      <ol className="flex flex-col gap-2 p-4 sm:flex-row sm:gap-0 sm:p-5">
        {steps.map((step, i) => {
          const s = STATUS[step.status]
          return (
            <li key={step.label} className="flex flex-1 items-center sm:min-w-0">
              <Link
                to={step.to}
                aria-current={step.status === 'active' ? 'step' : undefined}
                className={cn(
                  'flex min-h-11 flex-1 items-center gap-3 rounded-lg p-2 transition-colors hover:bg-muted-50 sm:flex-col sm:text-center',
                  step.status === 'active' && 'bg-accent-50 hover:bg-accent-100',
                )}
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-full',
                    s.dot,
                  )}
                >
                  <s.icon aria-hidden="true" className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{step.label}</span>
                  <span className="block truncate text-sm text-muted-600">{step.detail}</span>
                </span>
                <Badge tone={s.tone}>{s.text}</Badge>
              </Link>
              {i < steps.length - 1 && (
                <ChevronRight
                  aria-hidden="true"
                  className="mx-1 hidden size-4 shrink-0 text-muted-400 sm:block"
                />
              )}
            </li>
          )
        })}
      </ol>
    </Card>
  )
}
