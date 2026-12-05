import { createPortal } from 'react-dom'
import { getStudentName } from '@/services/mockApi'
import type { LessonPlanStep, StudentGroup, Worksheet } from '@/types'
import { groupLabel } from './groupLabel'
import { WorksheetPaper } from './WorksheetPaper'

type PrintPackProps = {
  title: string
  builtOn: string
  classLabel: string
  groups: StudentGroup[]
  steps: LessonPlanStep[]
  worksheets: Worksheet[]
}

/** Print-only copy of the pack, portalled to <body> so no app chrome prints. */
export function PrintPack({
  title,
  builtOn,
  classLabel,
  groups,
  steps,
  worksheets,
}: PrintPackProps) {
  const students = groups.reduce((n, g) => n + g.studentIds.length, 0)
  const sheets = worksheets.filter((w) => groups.some((g) => g.id === w.groupId))

  return createPortal(
    <div className="print-root reteach-print font-body text-[11pt] text-black">
      <section className="flex min-h-[260mm] flex-col justify-center">
        <p className="text-sm font-semibold tracking-widest uppercase">Shikkhok Lab</p>
        <h1 className="mt-2 font-display text-4xl font-bold">Reteach pack: {title}</h1>
        <p className="mt-3 text-lg">Built from Check results on {builtOn}</p>
        <p className="mt-1">
          {classLabel} · {students} students · {groups.length} groups · 40-minute lesson
        </p>
        <ol className="mt-10 list-decimal space-y-1 pl-5">
          <li>Groups</li>
          <li>Lesson plan</li>
          {sheets.map((w) => (
            <li key={w.id}>Worksheet: {w.title}</li>
          ))}
        </ol>
      </section>

      <section className="print-break">
        <h2 className="mb-4 font-display text-2xl font-bold">Groups</h2>
        <p className="mb-4 text-sm italic">
          A student with several misconceptions is placed in the earliest one in topic order.
        </p>
        {groups.map((g) => (
          <div key={g.id} className="mb-4 break-inside-avoid border-b border-black/30 pb-3">
            <h3 className="font-semibold">
              {g.name} {g.misconceptionId && `(${g.misconceptionId})`} · {g.studentIds.length}{' '}
              students
            </h3>
            <p className="text-sm">{g.focus}</p>
            <p className="text-sm">
              <b>Clearing move:</b> {g.activity}
            </p>
            <p className="mt-1 text-sm">
              {g.studentIds.map((id) => getStudentName(id) ?? id).join(', ')}
            </p>
          </div>
        ))}
      </section>

      <section className="print-break">
        <h2 className="mb-4 font-display text-2xl font-bold">Lesson plan (40 minutes)</h2>
        {steps.map((s) => (
          <div key={s.id} className="mb-4 grid break-inside-avoid grid-cols-[22mm_1fr] gap-3">
            <p className="font-semibold">
              {s.startMin}–{s.endMin} min
            </p>
            <div className="space-y-1 text-sm">
              <h3 className="text-base font-semibold">{s.title}</h3>
              <p>
                <b>Teaching move:</b> {s.move}
              </p>
              <p>{s.description}</p>
              {s.teacherSays && <p className="italic">{s.teacherSays}</p>}
              <ul className="list-disc pl-5">
                {s.tasks.map((t, i) => (
                  <li key={i}>
                    <b>{groupLabel(groups, t.groupId)}:</b> {t.task}
                  </li>
                ))}
              </ul>
              {s.materials.length > 0 && (
                <p>
                  <b>Materials:</b> {s.materials.join(', ')}
                </p>
              )}
            </div>
          </div>
        ))}
      </section>

      {sheets.map((w) => (
        <section key={w.id} className="print-break">
          <WorksheetPaper
            worksheet={w}
            group={groups.find((g) => g.id === w.groupId)}
            classLabel={classLabel}
            showAnswers={false}
            className="aspect-auto! max-w-none p-0! shadow-none"
          />
        </section>
      ))}
    </div>,
    document.body,
  )
}
