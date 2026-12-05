import type { CheckResults, Misconception, Student } from '@/types'

export type CellKind = 'correct' | 'misconception' | 'wrong' | 'blank'

export interface Cell {
  questionNumber: number
  answer: string
  kind: CellKind
  misconception?: Misconception
}

export interface StudentRow {
  student: Student
  cells: Cell[]
  score: number
  misconceptions: Misconception[]
}

export const cellStyle: Record<CellKind, string> = {
  correct: 'bg-success-100 text-success-700',
  misconception: 'bg-danger-600 text-white',
  wrong: 'bg-warning-100 text-warning-700',
  blank: 'bg-muted-100 text-muted-600',
}

export const cellLabel: Record<CellKind, string> = {
  correct: 'Correct',
  misconception: 'Matches a misconception',
  wrong: 'Other wrong answer',
  blank: 'Blank',
}

/** One row per student: each answer classified for the heatmap and the mobile detail sheet. */
export function buildRows({ test, section, summary }: CheckResults): StudentRow[] {
  const bank = new Map(summary.map((s) => [s.misconception.id, s.misconception]))
  const matched = new Map<string, Misconception>()
  for (const m of test.matches)
    for (const e of m.evidence) {
      const mis = bank.get(m.misconceptionId)
      if (mis) matched.set(`${m.studentId}:${e.questionNumber}`, mis)
    }

  return section.students.map((student) => {
    const answers = test.answers.filter((a) => a.studentId === student.id)
    const cells = test.questions.map((q): Cell => {
      const a = answers.find((x) => x.questionNumber === q.number)
      const misconception = matched.get(`${student.id}:${q.number}`)
      const answer = a?.answer ?? ''
      const kind: CellKind = !answer
        ? 'blank'
        : a?.correct
          ? 'correct'
          : misconception
            ? 'misconception'
            : 'wrong'
      return { questionNumber: q.number, answer, kind, misconception }
    })
    return {
      student,
      cells,
      score: cells.filter((c) => c.kind === 'correct').length,
      misconceptions: [...new Set(cells.flatMap((c) => c.misconception ?? []))],
    }
  })
}
