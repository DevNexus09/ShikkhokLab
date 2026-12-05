import { cn } from '@/lib/cn'
import type { DiagnosticQuestion } from '@/types'
import { MathText } from './MathText'

type SheetProps = {
  school: string
  title: string
  sectionName: string
  questions: DiagnosticQuestion[]
  className?: string
}

const corner = 'absolute size-[4cqw] bg-black'

/**
 * A4 answer sheet. Every size is in container-width units (cqw), so the same markup scales to
 * any preview width and prints at exactly 210 × 297 mm.
 */
export function DiagnosticSheet({ school, title, sectionName, questions, className }: SheetProps) {
  return (
    <div
      className={cn(
        'sheet-paper @container relative mx-auto aspect-[210/297] w-full max-w-[794px] bg-white text-black',
        className,
      )}
    >
      {/* Alignment markers the scanner uses to straighten the photo. */}
      <span aria-hidden="true" className={cn(corner, 'top-[4cqw] left-[4cqw]')} />
      <span aria-hidden="true" className={cn(corner, 'top-[4cqw] right-[4cqw]')} />
      <span aria-hidden="true" className={cn(corner, 'bottom-[4cqw] left-[4cqw]')} />
      <span aria-hidden="true" className={cn(corner, 'right-[4cqw] bottom-[4cqw]')} />

      <div className="absolute inset-x-[10cqw] top-[9cqw] bottom-[9cqw] flex flex-col text-[1.8cqw] leading-snug">
        <header className="text-center">
          <p className="font-display text-[2.8cqw] font-bold">{school}</p>
          <p className="mt-[0.5cqw] text-[2cqw]">
            {title} · {sectionName}
          </p>
        </header>

        <div className="mt-[2.5cqw] flex items-end gap-[2cqw] border-2 border-black p-[1.6cqw]">
          <span className="flex flex-1 items-end gap-[1cqw]">
            Name / নাম
            <span className="flex-1 border-b border-black" />
          </span>
          <span className="flex items-center gap-[1cqw]">
            Roll / রোল
            <span className="h-[5cqw] w-[11cqw] border-2 border-black" />
          </span>
        </div>

        <ol className="mt-[2cqw] flex flex-1 flex-col justify-between">
          {questions.map((q) => (
            <li key={q.number} className="flex items-center gap-[2cqw]">
              <span className="w-[3cqw] shrink-0 font-bold">{q.number}.</span>
              <span className="min-w-0 flex-1">
                <span className="block">
                  <MathText text={q.prompt} />
                </span>
                <span lang="bn" className="block text-[1.5cqw] text-muted-700">
                  {q.promptBn}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="h-[6cqw] w-[20cqw] shrink-0 border-2 border-black"
              />
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
