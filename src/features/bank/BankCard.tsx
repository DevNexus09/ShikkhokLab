import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { ProgressBar } from '@/components/ui/ProgressBar'
import { MathText } from '@/features/check/MathText'
import type { Misconception } from '@/types'

export function BankCard({ m }: { m: Misconception }) {
  return (
    <Link
      to={`/app/bank/${m.id}`}
      className="flex h-full flex-col gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm transition-colors hover:border-primary-300 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-muted-100 px-2 py-0.5 font-mono text-xs font-semibold text-muted-700">
          {m.id}
        </span>
        <Badge tone="accent" className="capitalize">
          {m.topic}
        </Badge>
      </div>
      <div>
        <h2 className="text-lg leading-snug font-semibold">{m.title.en}</h2>
        <p lang="bn" className="text-sm text-muted-600">
          {m.title.bn}
        </p>
      </div>
      <ProgressBar
        value={m.prevalence}
        max={100}
        label={`Seen in ${m.prevalence}% of sections`}
        showValue
        size="sm"
        tone="accent"
      />
      <div className="mt-auto rounded-xl bg-surface p-3 text-sm">
        <p className="text-muted-700">
          <MathText text={m.exampleItem} variant="inline" />
        </p>
        <p className="mt-1 font-semibold text-danger-700">
          Typical wrong answer: <MathText text={m.exampleWrongAnswer} variant="inline" />
        </p>
      </div>
    </Link>
  )
}
