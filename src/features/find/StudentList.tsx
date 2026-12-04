import { ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Drawer } from '@/components/ui/Drawer'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { cellLabel, cellStyle, type StudentRow } from './answerCells'
import { MathText } from './MathText'

/** Mobile view of the matrix: search, then a bottom sheet per student. */
export function StudentList({ rows, questions }: { rows: StudentRow[]; questions: number }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<StudentRow>()
  const q = query.trim().toLowerCase()
  const shown = rows.filter(
    (r) => !q || r.student.name.toLowerCase().includes(q) || String(r.student.roll) === q,
  )

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3.5 left-3 size-4 text-muted-600"
        />
        <Input
          label="Search students"
          hideLabel
          type="search"
          placeholder="Name or roll number"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9"
        />
      </div>
      <p className="text-sm text-muted-600" aria-live="polite">
        {shown.length} of {rows.length} students
      </p>
      <ul className="divide-y divide-line rounded-xl border border-line bg-white">
        {shown.map((r) => (
          <li key={r.student.id}>
            <button
              type="button"
              onClick={() => setOpen(r)}
              className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted-50"
            >
              <Avatar name={r.student.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.student.name}</span>
                <span className="block text-xs text-muted-600">
                  Roll {r.student.roll} · {r.score}/{questions} correct
                </span>
              </span>
              {r.misconceptions.length > 0 && (
                <Badge tone="danger">{r.misconceptions.length}</Badge>
              )}
              <ChevronRight aria-hidden="true" className="size-4 text-muted-600" />
            </button>
          </li>
        ))}
      </ul>

      <Drawer
        open={Boolean(open)}
        onClose={() => setOpen(undefined)}
        title={open?.student.name ?? ''}
        description={open && `Roll ${open.student.roll} · ${open.score}/${questions} correct`}
      >
        {open && (
          <div className="space-y-4 overflow-y-auto p-4">
            <div className="flex flex-wrap gap-2">
              {open.misconceptions.length === 0 ? (
                <Badge tone="success">No misconception found</Badge>
              ) : (
                open.misconceptions.map((m) => (
                  <Badge key={m.id} tone="danger">
                    {m.id} · {m.title.en}
                  </Badge>
                ))
              )}
            </div>
            <ol className="grid grid-cols-2 gap-2">
              {open.cells.map((c) => (
                <li key={c.questionNumber} className={cn('rounded-lg p-2.5', cellStyle[c.kind])}>
                  <span className="block text-xs font-semibold">
                    Q{c.questionNumber} · {c.misconception?.id ?? cellLabel[c.kind]}
                  </span>
                  <span className="block font-semibold">
                    {c.answer ? <MathText text={c.answer} variant="inline" /> : '—'}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Drawer>
    </div>
  )
}
