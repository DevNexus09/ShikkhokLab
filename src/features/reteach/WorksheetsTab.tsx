import { useState } from 'react'
import { Switch } from '@/components/ui/Switch'
import { cn } from '@/lib/cn'
import type { StudentGroup, Worksheet } from '@/types'
import { DoubtfulAnswers } from './DoubtfulAnswers'
import { WorksheetPaper } from './WorksheetPaper'

type WorksheetsTabProps = {
  worksheets: Worksheet[]
  groups: StudentGroup[]
  classLabel: string
  onSave: (worksheet: Worksheet) => Promise<void>
}

export function WorksheetsTab({ worksheets, groups, classLabel, onSave }: WorksheetsTabProps) {
  const shown = worksheets.filter((w) => groups.some((g) => g.id === w.groupId))
  const [activeId, setActiveId] = useState(shown[0]?.id)
  const [answers, setAnswers] = useState(false)
  const active = shown.find((w) => w.id === activeId) ?? shown[0]
  if (!active) return null

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="group" aria-label="Choose a worksheet" className="flex flex-wrap gap-2">
          {shown.map((w) => {
            const g = groups.find((x) => x.id === w.groupId)
            const on = w.id === active.id
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={on}
                onClick={() => setActiveId(w.id)}
                className={cn(
                  'min-h-11 rounded-full border px-3 text-sm font-semibold transition-colors',
                  on
                    ? 'border-primary-600 bg-primary-600 text-white'
                    : 'border-line bg-white text-muted-700 hover:border-line-strong',
                )}
              >
                {g?.name}
              </button>
            )
          })}
        </div>
        <Switch
          label="Answer key"
          checked={answers}
          onCheckedChange={setAnswers}
          className="lg:shrink-0"
        />
      </div>
      <DoubtfulAnswers key={active.id} worksheet={active} onSettle={onSave} />
      <div className="rounded-xl bg-muted-100 p-2 sm:p-6">
        <WorksheetPaper
          worksheet={active}
          group={groups.find((g) => g.id === active.groupId)}
          classLabel={classLabel}
          showAnswers={answers}
        />
      </div>
    </div>
  )
}
