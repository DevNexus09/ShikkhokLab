import { Sparkles } from 'lucide-react'
import { MathText } from '@/features/check/MathText'
import { cn } from '@/lib/cn'
import type { StudentGroup, Worksheet, WorksheetItem } from '@/types'

type WorksheetPaperProps = {
  worksheet: Worksheet
  group: StudentGroup | undefined
  classLabel: string
  showAnswers: boolean
  className?: string
}

function Question({
  n,
  item,
  showAnswers,
}: {
  n: string
  item: WorksheetItem
  showAnswers: boolean
}) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-x-2">
      <span className="font-semibold">{n}</span>
      <div className="min-w-0 space-y-2">
        <p className="leading-relaxed">
          <MathText text={item.prompt} />
        </p>
        {showAnswers ? (
          <p className="rounded bg-success-50 px-2 py-1 text-sm font-semibold text-success-700">
            Answer: <MathText text={item.answer} variant="inline" />
            {item.needsReview && ' (not checked yet)'}
          </p>
        ) : (
          <div aria-hidden="true" className="h-10 border-b border-dashed border-muted-400" />
        )}
      </div>
    </li>
  )
}

/** A4 worksheet. On small screens it grows to fit instead of keeping the A4 ratio. */
export function WorksheetPaper({
  worksheet,
  group,
  classLabel,
  showAnswers,
  className,
}: WorksheetPaperProps) {
  return (
    <article
      aria-label={`Worksheet: ${worksheet.title}`}
      className={cn(
        'mx-auto w-full max-w-[794px] bg-white p-5 text-black shadow-lift sm:aspect-[210/297] sm:p-12',
        className,
      )}
    >
      <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-black pb-3">
        <div>
          <p className="text-xs font-semibold tracking-wide uppercase">
            {classLabel} · {group?.name}
          </p>
          <h3 className="font-display text-xl font-bold sm:text-2xl">{worksheet.title}</h3>
        </div>
        <p className="text-sm">Name: ____________ Roll: ____</p>
      </header>
      <p className="mt-3 text-sm italic">{worksheet.instructions}</p>
      <ol className="mt-5 space-y-5">
        {worksheet.items.map((item, i) => (
          <Question key={i} n={`${i + 1}.`} item={item} showAnswers={showAnswers} />
        ))}
      </ol>
      {worksheet.stretch && (
        <section className="mt-6 rounded-lg border-2 border-dashed border-black p-3">
          <h4 className="flex items-center gap-1.5 font-semibold">
            <Sparkles aria-hidden="true" className="size-4" /> Stretch task
          </h4>
          <ul className="mt-2">
            <Question n="★" item={worksheet.stretch} showAnswers={showAnswers} />
          </ul>
        </section>
      )}
    </article>
  )
}
