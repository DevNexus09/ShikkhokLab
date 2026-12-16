/** Reteach packs and re-checks in the offline demo. Same exports as reteachHttp.ts. */
import { sections } from '@/data/classes'
import { diagnostics } from '@/data/diagnostics'
import { misconceptionBank } from '@/data/misconceptionBank'
import { recheckQuestions, rechecks } from '@/data/rechecks'
import { reteachBangla, reteachPacks } from '@/data/reteachPacks'
import type {
  DiagnosticTest,
  PackEdit,
  PackStatus,
  ProveResults,
  ReCheck,
  ReCheckDraft,
  ReCheckRow,
  ReteachPack,
  ReteachText,
  Student,
} from '@/types'
import { notFound, respond, summarizeTest } from './mockHelpers'
import { writePack } from './mockPack'

const allStudents = sections.flatMap((s) => s.students)
const packOf = (testId: string) => reteachPacks.find((p) => p.testId === testId)

export const getReteachPack = (testId: string): Promise<ReteachPack> => {
  const pack = packOf(testId)
  return pack ? respond(pack) : notFound('Reteach pack for test', testId)
}

export const getPackStatus = (testId: string): Promise<PackStatus> =>
  diagnostics.some((t) => t.id === testId)
    ? respond({ status: packOf(testId) ? 'ready' : 'none' })
    : notFound('Test', testId)

/** Simulated writer: the bank's own clearing moves and the test's own questions, in a fixed plan. */
export async function generateReteachPack(testId: string): Promise<ReteachPack> {
  const test = diagnostics.find((t) => t.id === testId)
  if (!test) return notFound('Test', testId)
  await respond(undefined)
  if (!packOf(testId)) reteachPacks.push(writePack(test))
  return getReteachPack(testId)
}

export function movePackStudent(
  testId: string,
  studentId: string,
  toGroupId: string,
): Promise<ReteachPack> {
  const pack = packOf(testId)
  const to = pack?.groups.find((g) => g.id === toGroupId)
  if (!pack || !to) return notFound('Group', toGroupId)
  const matches = diagnostics.find((t) => t.id === testId)?.matches ?? []
  if (to.misconceptionId === null && matches.some((m) => m.studentId === studentId))
    return Promise.reject(
      new Error('This student still holds a misconception, so they cannot join the secure group.'),
    )
  pack.groups = pack.groups.map((g) => {
    const rest = g.studentIds.filter((s) => s !== studentId)
    return { ...g, studentIds: g === to ? [...rest, studentId] : rest }
  })
  return respond({ ...pack })
}

export function savePack(testId: string, change: PackEdit): Promise<ReteachPack> {
  const pack = packOf(testId)
  if (!pack) return notFound('Reteach pack for test', testId)
  Object.assign(pack, change)
  return respond({ ...pack })
}

/** Simulated Sathi rewrite: returns a pre-written simple-Bangla version of the pack text. */
export const rewriteReteachInBangla = (testId: string): Promise<ReteachText> => {
  const text = reteachBangla[testId]
  return text ? respond(text) : notFound('Bangla rewrite for test', testId)
}

const summaryOf = (testId: string) => {
  const test = diagnostics.find((t) => t.id === testId)
  return test && summarizeTest(test)
}

export const getReChecks = (): Promise<ReCheckRow[]> =>
  respond(
    rechecks
      .map((recheck) => ({ recheck, test: summaryOf(recheck.testId)! }))
      .sort((a, b) => b.recheck.date.localeCompare(a.recheck.date)),
  )

export const getReCheck = (testId: string): Promise<ReCheck> => {
  const recheck = rechecks.find((r) => r.testId === testId)
  return recheck ? respond(recheck) : notFound('Re-check for test', testId)
}

const SHEETS = 'recheck-'
/** The demo has before-and-after figures for this test only, so every re-check ends there. */
const PROVED_TEST = 't-7a-fractions'

/** Creates the re-check, or finds the one there is. `sheetsId` is what gets printed and read. */
export async function createReCheck(testId: string, misconceptionIds?: string[]): Promise<ReCheck> {
  let recheck = rechecks.find((r) => r.testId === testId)
  if (!recheck) {
    const { questions } = await getReCheckDraft(testId)
    recheck = {
      id: `rc-${testId}`,
      testId,
      date: new Date().toISOString().slice(0, 10),
      status: 'not-printed',
      questions: questions.filter((q) =>
        q.predicted.some((p) => misconceptionIds?.includes(p.misconceptionId) ?? true),
      ),
      studentsChecked: 0,
      averageScoreBefore: 0,
      averageScoreAfter: 0,
      results: [],
    }
    rechecks.push(recheck)
  }
  return respond({ ...recheck, sheetsId: SHEETS + testId })
}

export function markReCheckPrinted(testId: string): Promise<void> {
  const recheck = rechecks.find((r) => r.testId === testId)
  if (recheck?.status === 'not-printed') recheck.status = 'printed'
  return respond(undefined)
}

export function getTest(id: string): Promise<DiagnosticTest> {
  const recheck = rechecks.find((r) => SHEETS + r.testId === id)
  const test = diagnostics.find((t) => t.id === (recheck?.testId ?? id))
  if (!test) return notFound('Test', id)
  if (!recheck) return respond(test)
  return respond({
    ...test,
    id,
    title: test.title.replace('diagnostic', 're-check'),
    status: 'draft',
    questions: recheck.questions.map((q, i) => ({ ...q, number: i + 1 })),
    answers: [],
    matches: [],
    lowConfidence: [],
    unmatchedClusters: [],
    recheckOf: PROVED_TEST,
  })
}

/** Simulated generator: the misconceptions found on the test, and the pre-written 5-item sheet. */
export const getReCheckDraft = (testId: string): Promise<ReCheckDraft> => {
  const test = diagnostics.find((t) => t.id === testId)
  const section = sections.find((s) => s.id === test?.sectionId)
  if (!test || !section) return notFound('Test', testId)
  const found = new Set(test.matches.map((m) => m.misconceptionId))
  const questions = (recheckQuestions[test.topic] ?? []).filter((q) =>
    q.predicted.some((p) => found.has(p.misconceptionId)),
  )
  // Only offer misconceptions the 5-item sheet can detect.
  const covered = new Set(questions.flatMap((q) => q.predicted.map((p) => p.misconceptionId)))
  return respond({
    test: summarizeTest(test),
    section,
    misconceptions: misconceptionBank.filter((m) => covered.has(m.id)),
    questions,
  })
}

export const getProveResults = (testId: string): Promise<ProveResults> => {
  const recheck = rechecks.find((r) => r.testId === testId && r.status === 'results-in')
  const test = summaryOf(testId)
  if (!recheck || !test) return notFound('Re-check results for test', testId)
  const student = (id: string) => allStudents.find((s) => s.id === id)!
  const movements = recheck.results.flatMap(({ misconceptionId, ...r }) =>
    [
      ...r.clearedStudentIds.map((id) => ({ id, status: 'cleared' as const })),
      ...r.stillHoldingStudentIds.map((id) => ({
        id,
        status: r.newStudentIds.includes(id) ? ('new' as const) : ('still' as const),
      })),
    ].map(({ id, status }) => ({ student: student(id), misconceptionId, status })),
  )
  const ids = new Set(recheck.results.map((r) => r.misconceptionId))
  return respond({
    recheck,
    test,
    misconceptions: misconceptionBank.filter((m) => ids.has(m.id)),
    movements: movements.sort((a, b) => a.student.roll - b.student.roll),
  })
}

export const getStudent = (id: string): Student | undefined => allStudents.find((s) => s.id === id)
