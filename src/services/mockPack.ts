import { sections } from '@/data/classes'
import { misconceptionBank } from '@/data/misconceptionBank'
import type { DiagnosticTest, LessonPlanStep, ReteachPack } from '@/types'

const TIMES = [
  ['Warm up', 0, 5],
  ['Group work', 5, 25],
  ['One more case', 25, 35],
  ['Exit check', 35, 40],
] as const

/** A pack for the offline demo, put together from the bank and the test. Nothing is generated. */
export function writePack(test: DiagnosticTest): ReteachPack {
  const section = sections.find((s) => s.id === test.sectionId)!
  // Everyone goes to the group of their first misconception in bank order.
  const groupOf = (studentId: string) =>
    misconceptionBank.find((b) =>
      test.matches.some((m) => m.studentId === studentId && m.misconceptionId === b.id),
    )?.id ?? null
  const held = misconceptionBank.filter((b) => section.students.some((s) => groupOf(s.id) === b.id))
  const students = (id: string | null) =>
    section.students.filter((s) => groupOf(s.id) === id).map((s) => s.id)
  const moves = held.flatMap((b) => b.clearingMoves)

  return {
    id: `rp-${test.id}`,
    testId: test.id,
    title: `${section.classLevel}${section.section} ${test.title.replace(' diagnostic', '')}`,
    createdAt: new Date().toISOString().slice(0, 10),
    groups: [
      ...held.map((b) => ({
        id: `g-${b.id.toLowerCase()}`,
        name: b.title.en,
        misconceptionId: b.id,
        studentIds: students(b.id),
        focus: b.description,
        activity: b.clearingMoves[0].description,
      })),
      {
        id: 'g-secure',
        name: 'Secure',
        misconceptionId: null,
        studentIds: students(null),
        focus: 'Nothing to clear. They explain their thinking to others.',
        activity: 'Write one new question for each group, with its answer.',
      },
    ],
    lessonPlan: TIMES.map(([title, startMin, endMin], i): LessonPlanStep => ({
      id: `step-${i + 1}`,
      startMin,
      endMin,
      title,
      move: moves[i % moves.length].title,
      description: moves[i % moves.length].description,
      tasks: [{ groupId: null, task: moves[i % moves.length].example }],
      materials: ['Printed worksheets'],
    })),
    worksheets: held.map((b) => ({
      id: `ws-${b.id.toLowerCase()}`,
      groupId: `g-${b.id.toLowerCase()}`,
      title: b.title.en,
      instructions: 'Answer each question, then say how you know.',
      items: test.questions
        .filter((q) => q.predicted.some((p) => p.misconceptionId === b.id))
        .map((q) => ({ prompt: q.prompt, answer: q.correctAnswer })),
    })),
  }
}
