import { AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { MathText } from '@/features/check/MathText'
import type { Worksheet, WorksheetItem } from '@/types'

type DoubtfulAnswersProps = {
  worksheet: Worksheet
  /** Saves the worksheet with the answer the teacher settled on. */
  onSettle: (worksheet: Worksheet) => Promise<void>
}

/** Worksheet answers that could not be checked by code: the teacher confirms or corrects them. */
export function DoubtfulAnswers({ worksheet, onSettle }: DoubtfulAnswersProps) {
  const { items, stretch } = worksheet
  const doubtful = [...items, ...(stretch ? [stretch] : [])].filter((i) => i.needsReview)
  if (doubtful.length === 0) return null

  const settle = (item: WorksheetItem, answer: string) => {
    const fix = (i: WorksheetItem) => (i === item ? { prompt: i.prompt, answer } : i)
    return onSettle({ ...worksheet, items: items.map(fix), stretch: stretch && fix(stretch) })
  }

  return (
    <section className="space-y-3 rounded-xl border border-warning-100 bg-warning-50 p-4">
      <h3 className="flex items-center gap-2 font-semibold text-warning-700">
        <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
        Check {doubtful.length === 1 ? 'this answer' : 'these answers'} before you print
      </h3>
      <ul className="space-y-4">
        {doubtful.map((item) => (
          <DoubtfulAnswer key={item.prompt} item={item} onSettle={settle} />
        ))}
      </ul>
    </section>
  )
}

type DoubtfulAnswerProps = {
  item: WorksheetItem
  onSettle: (item: WorksheetItem, answer: string) => Promise<void>
}

function DoubtfulAnswer({ item, onSettle }: DoubtfulAnswerProps) {
  const [answer, setAnswer] = useState(item.answer)
  const [saving, setSaving] = useState(false)
  return (
    <li>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          setSaving(true)
          void onSettle(item, answer.trim()).finally(() => setSaving(false))
        }}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm">
            <MathText text={item.prompt} variant="inline" />
          </p>
          <Input
            label="Right answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            required
          />
        </div>
        <Button type="submit" variant="outline" loading={saving} disabled={!answer.trim()}>
          Answer is right
        </Button>
      </form>
    </li>
  )
}
