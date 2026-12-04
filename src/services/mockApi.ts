import { CURRENT_TEACHER_ID, sections, teachers } from '@/data/classes'
import { diagnostics } from '@/data/diagnostics'
import { misconceptionBank } from '@/data/misconceptionBank'
import { notifications } from '@/data/notifications'
import { personas } from '@/data/personas'
import { practiceSessions } from '@/data/practiceSessions'
import { principalStats } from '@/data/principal'
import { rechecks } from '@/data/rechecks'
import { reteachPacks } from '@/data/reteachPacks'
import { newTeacherReadiness } from '@/data/readiness'
import { SATHI_FALLBACK, helpSnippets, sathiScripts } from '@/data/sathi'
import type {
  AppNotification,
  ClassSection,
  DiagnosticTest,
  FindResults,
  HelpSnippet,
  MentorInboxItem,
  Misconception,
  Persona,
  PracticeSession,
  PrincipalStats,
  ReadinessProgress,
  ReCheck,
  ReteachPack,
  SathiMessage,
  SessionSummary,
  Teacher,
  TestSummary,
} from '@/types'

/** Every call waits 300–900 ms so loading states are visible in the demo. */
function respond<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 300 + Math.random() * 600))
}

function notFound(what: string, id: string): Promise<never> {
  return new Promise((_, reject) =>
    setTimeout(
      () => reject(new Error(`${what} "${id}" was not found.`)),
      300 + Math.random() * 300,
    ),
  )
}

const allStudents = sections.flatMap((s) => s.students)

function averageScore(test: DiagnosticTest): number {
  return Math.round((test.answers.filter((a) => a.correct).length / test.answers.length) * 100)
}

function summarizeTest(test: DiagnosticTest): TestSummary {
  const section = sections.find((s) => s.id === test.sectionId)
  const counts = new Map<string, number>()
  for (const m of test.matches)
    counts.set(m.misconceptionId, (counts.get(m.misconceptionId) ?? 0) + 1)
  const [top] = [...counts].sort((a, b) => b[1] - a[1])
  return {
    id: test.id,
    title: test.title,
    topic: test.topic,
    sectionId: test.sectionId,
    sectionName: section?.name ?? test.sectionId,
    date: test.date,
    status: test.status,
    studentCount: section?.students.length ?? 0,
    averageScore: averageScore(test),
    topMisconceptionId: top?.[0],
    topMisconceptionCount: top?.[1] ?? 0,
    hasRecheck: Boolean(test.recheckId),
  }
}

function summarizeSession(s: PracticeSession): SessionSummary {
  return {
    id: s.id,
    title: s.title,
    date: s.date,
    durationSec: s.durationSec,
    mode: s.mode,
    overall: s.coachScore.overall,
    misconceptionIds: s.misconceptionIds,
    clearedCount: s.knowledgeEvents.filter((e) => e.change === 'cleared').length,
    mentorStatus: s.mentorStatus,
  }
}

// ---------------------------------------------------------------- People and classes

export const getCurrentTeacher = (): Promise<Teacher> =>
  respond(teachers.find((t) => t.id === CURRENT_TEACHER_ID)!)

export const getTeachers = (): Promise<Teacher[]> => respond(teachers)

export const getNotifications = (): Promise<AppNotification[]> => respond(notifications)

export const getClasses = (): Promise<ClassSection[]> => respond(sections)

export const getClass = (id: string): Promise<ClassSection> => {
  const section = sections.find((s) => s.id === id)
  return section ? respond(section) : notFound('Class', id)
}

export const getPersonas = (): Promise<Persona[]> => respond(personas)

// ---------------------------------------------------------------- Misconception bank

export const getBank = (): Promise<Misconception[]> => respond(misconceptionBank)

export const getBankEntry = (id: string): Promise<Misconception> => {
  const entry = misconceptionBank.find((m) => m.id.toLowerCase() === id.toLowerCase())
  return entry ? respond(entry) : notFound('Misconception', id)
}

// ---------------------------------------------------------------- Find

export const getTests = (): Promise<TestSummary[]> =>
  respond(diagnostics.map(summarizeTest).sort((a, b) => b.date.localeCompare(a.date)))

export const getTest = (id: string): Promise<DiagnosticTest> => {
  const test = diagnostics.find((t) => t.id === id)
  return test ? respond(test) : notFound('Test', id)
}

export const getFindResults = (testId: string): Promise<FindResults> => {
  const test = diagnostics.find((t) => t.id === testId)
  const section = sections.find((s) => s.id === test?.sectionId)
  if (!test || !section) return notFound('Test', testId)
  const ids = [...new Set(test.matches.map((m) => m.misconceptionId))]
  const summary = ids
    .map((id) => {
      const studentIds = test.matches
        .filter((m) => m.misconceptionId === id)
        .map((m) => m.studentId)
      return {
        misconception: misconceptionBank.find((b) => b.id === id)!,
        count: studentIds.length,
        students: section.students.filter((s) => studentIds.includes(s.id)),
      }
    })
    .sort((a, b) => b.count - a.count)
  const withAny = new Set(test.matches.map((m) => m.studentId))
  return respond({
    test,
    section,
    averageScore: averageScore(test),
    summary,
    secureStudents: section.students.filter((s) => !withAny.has(s.id)),
  })
}

export interface ProcessingProgress {
  percent: number
  stage: string
  processed: number
  total: number
}

const STAGES = [
  'Straightening photos',
  'Finding roll numbers',
  'Reading handwriting',
  'Matching answers to the misconception bank',
  'Grouping students',
]

/**
 * Pretends to read answer-sheet photos. Nothing leaves the browser: the files are only counted.
 * Resolves after about 4 seconds with the id of the demo results.
 */
export function simulateSheetProcessing(
  files: File[],
  onProgress: (progress: ProcessingProgress) => void,
): Promise<{ testId: string; sheetsRead: number; lowConfidence: number }> {
  const total = files.length
  const steps = 20
  return new Promise((resolve) => {
    let step = 0
    const timer = setInterval(() => {
      step += 1
      const percent = Math.round((step / steps) * 100)
      onProgress({
        percent,
        stage:
          STAGES[Math.min(STAGES.length - 1, Math.floor((step - 1) / (steps / STAGES.length)))],
        processed: Math.round((percent / 100) * total),
        total,
      })
      if (step === steps) {
        clearInterval(timer)
        const demo = diagnostics[0]
        resolve({ testId: demo.id, sheetsRead: total, lowConfidence: demo.lowConfidence.length })
      }
    }, 200)
  })
}

// ---------------------------------------------------------------- Practise

export const getReadiness = (): Promise<ReadinessProgress> => respond(newTeacherReadiness)

export const getSessions = (): Promise<SessionSummary[]> =>
  respond(practiceSessions.map(summarizeSession).sort((a, b) => b.date.localeCompare(a.date)))

export const getSession = (id: string): Promise<PracticeSession> => {
  const session = practiceSessions.find((s) => s.id === id)
  return session ? respond(session) : notFound('Practice session', id)
}

// ---------------------------------------------------------------- Reteach and Prove

export const getReteachPack = (testId: string): Promise<ReteachPack> => {
  const pack = reteachPacks.find((p) => p.testId === testId)
  return pack ? respond(pack) : notFound('Reteach pack for test', testId)
}

export const getReChecks = (): Promise<ReCheck[]> => respond(rechecks)

export const getReCheck = (testId: string): Promise<ReCheck> => {
  const recheck = rechecks.find((r) => r.testId === testId)
  return recheck ? respond(recheck) : notFound('Re-check for test', testId)
}

// ---------------------------------------------------------------- Mentor and principal

export const getMentorInbox = (): Promise<MentorInboxItem[]> =>
  respond(
    practiceSessions
      .filter((s) => s.mentorStatus !== 'not-shared')
      .map((s) => ({
        session: summarizeSession(s),
        teacherName: teachers.find((t) => t.id === s.teacherId)?.name ?? '',
        sharedAt: s.date,
        note:
          s.mentorStatus === 'pending'
            ? 'Rehearsed all three fraction misconceptions before tomorrow’s reteach lesson. Is the finger vote enough of a check?'
            : 'Would value your eyes on how I handle Rafi and Sabbir.',
        commentCount: s.mentorComments.length,
      }))
      .sort((a, b) => b.sharedAt.localeCompare(a.sharedAt)),
  )

export const getPrincipalStats = (): Promise<PrincipalStats> => respond(principalStats)

// ---------------------------------------------------------------- Shikkhok Sathi

let messageSeq = 0

/** Keyword-matched scripted reply. Nothing is generated; unknown questions get an honest fallback. */
export function askSathi(question: string): Promise<SathiMessage> {
  const q = question.toLowerCase()
  const best = sathiScripts
    .map((script) => ({
      script,
      hits: script.keywords.filter((k) => q.includes(k.toLowerCase())).length,
    }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)[0]
  messageSeq += 1
  return respond(
    best
      ? {
          id: `sathi-${messageSeq}`,
          role: 'sathi',
          text: best.script.answer,
          citations: best.script.citations,
          actions: best.script.actions,
        }
      : { id: `sathi-${messageSeq}`, role: 'sathi', text: SATHI_FALLBACK },
  )
}

export const getSathiSuggestions = (): Promise<string[]> =>
  respond(sathiScripts.map((s) => s.question))

export const getHelpSnippets = (): Promise<HelpSnippet[]> => respond(helpSnippets)

export const getStudentName = (id: string): string | undefined =>
  allStudents.find((s) => s.id === id)?.name
