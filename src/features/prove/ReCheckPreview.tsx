import { Info } from 'lucide-react'
import { Checkbox } from '@/components/ui/Checkbox'
import { MathText } from '@/features/check/MathText'
import type { DiagnosticQuestion, Misconception } from '@/types'

type ReCheckPreviewProps = {
  misconceptions: Misconception[]
  selected: Set<string>
  onToggle: (id: string) => void
  questions: DiagnosticQuestion[]
}

/** Step 2: misconceptions found on the original test (pre-ticked) and the generated questions. */
export function ReCheckPreview({
  misconceptions,
  selected,
  onToggle,
  questions,
}: ReCheckPreviewProps) {
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">
          Misconceptions to re-check (found on the original test)
        </legend>
        {misconceptions.map((m) => (
          <Checkbox
            key={m.id}
            checked={selected.has(m.id)}
            onChange={() => onToggle(m.id)}
            label={
              <>
                <span className="font-semibold">{m.id}</span> {m.title.en}
              </>
            }
          />
        ))}
      </fieldset>

      <section aria-labelledby="rc-questions" className="space-y-3">
        <h3 id="rc-questions" className="text-sm font-semibold">
          {questions.length} generated questions, with new numbers
        </h3>
        {questions.length === 0 ? (
          <p className="text-sm text-muted-600">Tick at least one misconception.</p>
        ) : (
          <ol className="space-y-2">
            {questions.map((q, i) => (
              <li key={q.number} className="rounded-lg border border-line bg-white p-3 text-sm">
                <p className="font-medium">
                  {i + 1}. <MathText text={q.prompt} variant="inline" />
                </p>
                <p className="mt-1 text-muted-700" lang="bn">
                  {q.promptBn}
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-700">
                  <span>
                    Correct: <strong className="text-success-700">{q.correctAnswer}</strong>
                  </span>
                  {q.predicted.map((p) => (
                    <span key={p.misconceptionId}>
                      {p.misconceptionId} answer:{' '}
                      <strong className="text-danger-700">{p.answer}</strong>
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="flex items-start gap-2 rounded-lg border border-info-100 bg-info-50 px-3 py-2 text-sm text-info-700">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Each question still has a distinct wrong answer for each target misconception, so the
        re-check can detect it.
      </p>
    </div>
  )
}
