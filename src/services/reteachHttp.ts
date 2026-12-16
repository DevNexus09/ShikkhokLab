/** Reteach packs and re-checks on the real API. Same exports as reteachMock.ts. */
import type {
  ClassSection,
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
import { request } from './http'

const at = (testId: string) => `/reteach/${encodeURIComponent(testId)}`

/** Packs and their groups hold student ids; the teacher's own classes say who they are. */
const students = new Map<string, Student>()
export const getStudent = (studentId: string): Student | undefined => students.get(studentId)

export async function getReteachPack(testId: string): Promise<ReteachPack> {
  const [pack, sections] = await Promise.all([
    request<ReteachPack>(at(testId)),
    request<ClassSection[]>('/sections'),
  ])
  for (const student of sections.flatMap((s) => s.students)) students.set(student.id, student)
  return pack
}

export const getPackStatus = (testId: string): Promise<PackStatus> =>
  request(`${at(testId)}/status`)

const POLL_MS = 2000
const GIVE_UP_MS = 10 * 60_000

/** Asks for the pack, or joins one being written, and waits until it is ready. */
export async function generateReteachPack(testId: string): Promise<ReteachPack> {
  await request(`${at(testId)}:generate`, { method: 'POST' })
  for (const start = Date.now(); Date.now() - start < GIVE_UP_MS;) {
    const { status } = await getPackStatus(testId)
    if (status === 'ready') return getReteachPack(testId)
    if (status !== 'generating') throw new Error('The pack could not be written. Please try again.')
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
  throw new Error('This is taking longer than usual. Come back in a few minutes.')
}

export const movePackStudent = (
  testId: string,
  studentId: string,
  toGroupId: string,
): Promise<ReteachPack> =>
  request(`${at(testId)}/groups`, { method: 'PATCH', body: { studentId, toGroupId } })

export const savePack = (testId: string, change: PackEdit): Promise<ReteachPack> =>
  request(at(testId), { method: 'PATCH', body: change })

export const rewriteReteachInBangla = (testId: string): Promise<ReteachText> =>
  request(`${at(testId)}/rewrite-bn`, { method: 'POST' })

export const getReChecks = (): Promise<ReCheckRow[]> => request('/rechecks')
export const getReCheck = (testId: string): Promise<ReCheck> =>
  request(`/rechecks/${encodeURIComponent(testId)}`)
export const getReCheckDraft = (testId: string): Promise<ReCheckDraft> =>
  request(`/rechecks/${encodeURIComponent(testId)}/draft`)
export const getProveResults = (testId: string): Promise<ProveResults> =>
  request(`/prove/${encodeURIComponent(testId)}`)

/** Creates the re-check, or finds the one there is. `sheetsId` is what gets printed and read. */
export const createReCheck = (testId: string, misconceptionIds?: string[]): Promise<ReCheck> =>
  request('/rechecks', { method: 'POST', body: { testId, misconceptionIds } })

export async function markReCheckPrinted(testId: string): Promise<void> {
  await request(`/rechecks/${encodeURIComponent(testId)}/printed`, { method: 'POST' })
}

export const getTest = (testId: string): Promise<DiagnosticTest> =>
  request(`/tests/${encodeURIComponent(testId)}`)
