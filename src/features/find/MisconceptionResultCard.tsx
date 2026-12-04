import { BookOpen, ChevronDown, Mic } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/ProgressBar'
import type { DiagnosticTest, MisconceptionSummary } from '@/types'
import { MathText } from './MathText'

type CardProps = { item: MisconceptionSummary; test: DiagnosticTest; total: number }

const SHOWN_AVATARS = 4

export function MisconceptionResultCard({ item, test, total }: CardProps) {
  const { misconception: m, count, students } = item
  const extra = students.length - SHOWN_AVATARS
  const correctFor = (n: number) => test.questions.find((q) => q.number === n)?.correctAnswer ?? ''

  return (
    <Card className="flex flex-col">
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-muted-100 px-2 py-0.5 font-mono text-xs font-semibold text-muted-700">
                {m.id}
              </span>
              <Badge tone="accent" className="capitalize">
                {m.topic}
              </Badge>
            </div>
            <h3 className="mt-2 text-lg leading-snug font-semibold">{m.title.en}</h3>
            <p lang="bn" className="text-sm text-muted-600">
              {m.title.bn}
            </p>
          </div>
          <p className="font-display text-3xl font-bold text-danger-700 tabular-nums">
            {count}
            <span className="text-base font-semibold text-muted-600"> of {total}</span>
          </p>
        </div>

        <ProgressBar
          value={count}
          max={total}
          label={`${count} of ${total} students hold ${m.id}`}
          hideLabel
          tone="danger"
        />

        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            {students.slice(0, SHOWN_AVATARS).map((s) => (
              <Avatar key={s.id} name={s.name} size="sm" className="ring-2 ring-white" />
            ))}
          </div>
          {extra > 0 && <span className="text-sm font-semibold text-muted-700">+{extra}</span>}
          <span className="sr-only">Students: {students.map((s) => s.name).join(', ')}</span>
        </div>
      </div>

      <details className="group border-t border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-primary-700 hover:bg-muted-50 sm:px-5 [&::-webkit-details-marker]:hidden">
          Students, evidence and how to clear it
          <ChevronDown
            aria-hidden="true"
            className="size-4 transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="space-y-5 px-4 pb-5 sm:px-5">
          <ul className="divide-y divide-line rounded-lg border border-line">
            {students.map((s) => {
              const match = test.matches.find(
                (x) => x.studentId === s.id && x.misconceptionId === m.id,
              )
              return (
                <li key={s.id} className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:gap-4">
                  <span className="shrink-0 font-medium sm:w-44">
                    {s.name} <span className="text-sm text-muted-600">· Roll {s.roll}</span>
                  </span>
                  <span className="space-y-0.5 text-sm text-muted-700">
                    {match?.evidence.map((e) => (
                      <span key={e.questionNumber} className="block">
                        <strong className="text-ink">Q{e.questionNumber}:</strong> wrote{' '}
                        <strong className="text-danger-700">
                          <MathText text={e.studentAnswer} variant="inline" />
                        </strong>{' '}
                        <span className="text-muted-600">
                          (correct:{' '}
                          <MathText text={correctFor(e.questionNumber)} variant="inline" />)
                        </span>{' '}
                        · predicted by this misconception
                      </span>
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-lg bg-muted-50 p-4">
              <h4 className="text-sm font-semibold">Why this happens</h4>
              <p className="mt-1 text-sm text-muted-700">{m.description}</p>
            </section>
            <section className="rounded-lg bg-primary-50 p-4">
              <h4 className="text-sm font-semibold">How to clear it</h4>
              <ul className="mt-1 space-y-1.5 text-sm text-muted-700">
                {m.clearingMoves.map((move) => (
                  <li key={move.title}>
                    <strong className="text-ink">{move.title}.</strong> {move.description}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="flex flex-wrap gap-2">
            <ButtonLink to={`/app/practise?misconception=${m.id}`} size="sm">
              <Mic aria-hidden="true" /> Rehearse this misconception
            </ButtonLink>
            <ButtonLink to={`/app/bank/${m.id}`} size="sm" variant="outline">
              <BookOpen aria-hidden="true" /> View in bank
            </ButtonLink>
          </div>
        </div>
      </details>
    </Card>
  )
}
