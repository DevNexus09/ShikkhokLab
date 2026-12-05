import { Check, ChevronRight, CircleDashed, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, CardHeader } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

type Status = 'done' | 'active' | 'todo'

const STEPS: { label: string; detail: string; to: string; status: Status }[] = [
  { label: 'Check', detail: 'Diagnostic marked', to: '/app/check/t-7a-fractions', status: 'done' },
  { label: 'Practise', detail: '4 rehearsals', to: '/app/practise', status: 'done' },
  { label: 'Teach', detail: 'Reteach lesson', to: '/app/reteach/t-7a-fractions', status: 'active' },
  { label: 'Prove', detail: 'Run the re-check', to: '/app/prove', status: 'todo' },
]

const STATUS: Record<Status, { text: string; tone: BadgeTone; icon: typeof Check; dot: string }> = {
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

export function LoopTracker({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <CardHeader title="Your loop this week" description="7A · Fractions" />
      <ol className="flex flex-col gap-2 p-4 sm:flex-row sm:gap-0 sm:p-5">
        {STEPS.map((step, i) => {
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
              {i < STEPS.length - 1 && (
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
