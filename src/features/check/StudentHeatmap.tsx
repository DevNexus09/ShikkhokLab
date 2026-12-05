import { Tooltip } from '@/components/ui/Tooltip'
import { cn } from '@/lib/cn'
import { cellLabel, cellStyle, type Cell, type CellKind, type StudentRow } from './answerCells'

const symbol: Record<CellKind, string> = { correct: '✓', misconception: '', wrong: '✗', blank: '–' }

function HeatCell({ cell, side }: { cell: Cell; side: 'top' | 'bottom' }) {
  const box = cn(
    'flex h-9 min-w-12 items-center justify-center rounded text-xs font-semibold',
    cellStyle[cell.kind],
  )
  if (cell.kind !== 'misconception' || !cell.misconception)
    return (
      <span className={box}>
        <span aria-hidden="true">{symbol[cell.kind]}</span>
        <span className="sr-only">
          {cellLabel[cell.kind]}: {cell.answer || 'no answer'}
        </span>
      </span>
    )
  const m = cell.misconception
  return (
    <Tooltip
      side={side}
      content={
        <>
          {m.id}: {m.title.en}
          <span className="block font-normal opacity-80">Wrote {cell.answer}</span>
        </>
      }
    >
      <span tabIndex={0} className={cn(box, 'w-full cursor-help font-mono')}>
        {m.id}
        <span className="sr-only">: wrote {cell.answer}</span>
      </span>
    </Tooltip>
  )
}

export function StudentHeatmap({ rows, questions }: { rows: StudentRow[]; questions: number }) {
  return (
    <div className="space-y-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-700" aria-label="Legend">
        {(Object.keys(cellStyle) as CellKind[]).map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('size-3.5 rounded-sm', cellStyle[k])} />
            {cellLabel[k]}
          </li>
        ))}
      </ul>
      <div className="max-h-[36rem] overflow-auto rounded-xl border border-line bg-white">
        <table className="w-full border-separate border-spacing-1 text-sm">
          <caption className="sr-only">Every student's answer to every question</caption>
          <thead className="sticky top-0 z-10 bg-white">
            <tr>
              <th scope="col" className="sticky left-0 bg-white px-2 py-2 text-left font-semibold">
                Student
              </th>
              {Array.from({ length: questions }, (_, i) => (
                <th key={i} scope="col" className="px-1 py-2 text-xs font-semibold text-muted-700">
                  Q{i + 1}
                </th>
              ))}
              <th scope="col" className="px-2 py-2 text-xs font-semibold text-muted-700">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.student.id}>
                <th
                  scope="row"
                  className="sticky left-0 bg-white px-2 text-left font-medium whitespace-nowrap"
                >
                  {r.student.name}
                  <span className="ml-1 text-xs text-muted-600">#{r.student.roll}</span>
                </th>
                {r.cells.map((c) => (
                  <td key={c.questionNumber}>
                    {/* Tooltips near the top open downwards so the scroll box does not clip them. */}
                    <HeatCell cell={c} side={i < 2 ? 'bottom' : 'top'} />
                  </td>
                ))}
                <td className="px-2 text-center font-semibold tabular-nums">
                  {r.score}/{questions}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
