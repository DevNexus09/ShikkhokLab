/**
 * The real API, with exactly the same exports as mockApi.ts (checked in contract.ts).
 * Picked at build time when VITE_API_MODE=http (see vite.config.ts).
 */
import type {
  AppNotification,
  BankSighting,
  CheckResults,
  ClassSection,
  DiagnosticQuestion,
  HelpSnippet,
  MentorAgreement,
  MentorInboxItem,
  Misconception,
  Persona,
  PracticeProgress,
  PracticeSession,
  PrincipalStats,
  PrincipalSummary,
  ReadinessProgress,
  Role,
  RubricScores,
  SathiAsk,
  SathiEvent,
  SathiMessage,
  SessionSummary,
  SimScript,
  Teacher,
  TeacherDashboard,
  TestSummary,
  Topic,
} from '@/types'
import { request, requestFile, streamEvents } from './http'
import { LIVE_SESSION_ID } from './simulated'

export * from './accountHttp'
export * from './adminHttp'
export * from './checkHttp'
export * from './liveHttp'
export * from './reteachHttp'
export { LIVE_SESSION_ID, PROCESSING_STAGES, type ProcessingProgress } from './simulated'

const id = encodeURIComponent

// ---------------------------------------------------------------- People and classes

export const getCurrentTeacher = (): Promise<Teacher> => request('/me')
export const getTeachers = (): Promise<Teacher[]> => request('/teachers')
export const getNotifications = (): Promise<AppNotification[]> => request('/notifications')
export async function readNotification(notificationId: string): Promise<void> {
  await request(`/notifications/${id(notificationId)}/read`, { method: 'POST' })
}
export const getClasses = (): Promise<ClassSection[]> => request('/sections')
export const getClass = (sectionId: string): Promise<ClassSection> =>
  request(`/sections/${id(sectionId)}`)
export const getPersonas = (): Promise<Persona[]> => request('/personas')

// ---------------------------------------------------------------- Misconception bank

export const getBank = (): Promise<Misconception[]> => request('/bank')
export const getBankEntry = (entryId: string): Promise<Misconception> =>
  request(`/bank/${id(entryId)}`)
export const getBankSightings = (entryId: string): Promise<BankSighting[]> =>
  request(`/bank/${id(entryId)}/sightings`)

// ---------------------------------------------------------------- Check

export const getTests = (): Promise<TestSummary[]> => request('/tests')
export const getCheckResults = (testId: string): Promise<CheckResults> =>
  request(`/tests/${id(testId)}/results`)
export const getSheetQuestions = (topic: Topic): Promise<DiagnosticQuestion[]> =>
  request(`/sheets/${id(topic)}/questions`)

// ---------------------------------------------------------------- Practise

export const getReadiness = (): Promise<ReadinessProgress> => request('/practise/readiness')
export const getSessions = (): Promise<SessionSummary[]> => request('/practise/sessions')
export const getPracticeProgress = (): Promise<PracticeProgress> => request('/practise/progress')
export const getSimScript = (): Promise<SimScript> => request('/practise/sim-script')

export async function getSession(sessionId: string): Promise<PracticeSession> {
  if (sessionId !== LIVE_SESSION_ID) return request(`/practise/sessions/${id(sessionId)}`)
  // The demo tour's link: the newest session.
  const [newest] = await getSessions()
  if (!newest) throw new Error('Practise a lesson first.')
  return request(`/practise/sessions/${id(newest.id)}`)
}

// ---------------------------------------------------------------- Mentor and principal

export const getMentorInbox = (): Promise<MentorInboxItem[]> => request('/mentor/inbox')
export const getMentor = (): Promise<Teacher> => request('/me/mentor')
export const getMentorAgreement = (): Promise<MentorAgreement> => request('/mentor/agreement')

/** The note is for the mentor: what to look at. */
export async function shareSessionWithMentor(sessionId: string, note = ''): Promise<true> {
  await request(`/practise/sessions/${id(sessionId)}/share`, { method: 'POST', body: { note } })
  return true
}

export async function submitMentorReview(
  sessionId: string,
  scores: RubricScores,
  pins: { t: number; text: string }[],
): Promise<void> {
  await request(`/mentor/reviews/${id(sessionId)}`, { method: 'POST', body: { scores, pins } })
}

export const getPrincipalStats = (): Promise<PrincipalStats> => request('/principal/stats')
export const getTeacherDashboard = (): Promise<TeacherDashboard> => request('/dashboard/teacher')
export const getPrincipalSummary = (): Promise<PrincipalSummary> => request('/principal/summary')
export const exportSchoolReport = (): Promise<Blob> =>
  requestFile('/principal/reports', { method: 'POST' })

// ---------------------------------------------------------------- Shikkhok Sathi

const HISTORY_TURNS = 10
const HISTORY_CHARS = 2000

/** The role argument is for the mock: the server takes the role from the session. */
export async function askSathi(
  question: string,
  _role: Role,
  { history = [], onText }: SathiAsk = {},
): Promise<SathiMessage> {
  const turns = history
    .slice(-HISTORY_TURNS)
    .map(({ role, text }) => ({ role, text: text.slice(0, HISTORY_CHARS) }))
  let text = ''
  let reply: SathiMessage | undefined
  await streamEvents<SathiEvent>('/sathi/messages', { question, history: turns }, (e) => {
    if (e.type === 'error') throw new Error(e.text)
    if (e.type === 'message') reply = e.message
    text = e.type === 'text' ? text + e.text : ''
    onText?.(text)
  })
  if (!reply) throw new Error('The connection was lost. Please ask again.')
  return reply
}
export const getSathiSuggestions: (role: Role) => Promise<string[]> = () =>
  request('/sathi/suggestions')

export const getHelpSnippets = (): Promise<HelpSnippet[]> => request('/help/snippets')
