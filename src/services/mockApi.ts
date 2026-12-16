import { CURRENT_TEACHER_ID, sections, teachers } from '@/data/classes'
import { NEW_TEACHER_TARGET_SESSIONS, classTrend, teachingMoves } from '@/data/dashboard'
import { diagnostics } from '@/data/diagnostics'
import { mentorAgreement, shareNotes } from '@/data/mentor'
import { misconceptionBank } from '@/data/misconceptionBank'
import { notifications } from '@/data/notifications'
import { personas } from '@/data/personas'
import { practiceSessions } from '@/data/practiceSessions'
import { principalStats } from '@/data/principal'
import { rechecks } from '@/data/rechecks'
import { newTeacherReadiness } from '@/data/readiness'
import {
  SATHI_FALLBACK,
  SATHI_PRINCIPAL_ONLY,
  SATHI_SUGGESTED,
  SATHI_SUGGESTED_PRINCIPAL,
  helpSnippets,
  sathiScripts,
} from '@/data/sathi'
import { simScript } from '@/data/simScript'
import { averageScore, notFound, respond, summarizeTest } from './mockHelpers'
import { LIVE_SESSION_ID, liveSessionFrom } from './simulated'
import type {
  AppNotification,
  BankSighting,
  ClassSection,
  DiagnosticQuestion,
  CheckResults,
  HelpSnippet,
  MentorAgreement,
  MentorComment,
  MentorInboxItem,
  Misconception,
  Persona,
  PracticeProgress,
  PracticeSession,
  PrincipalStats,
  PrincipalSummary,
  ReadinessProgress,
  Role,
  RubricKey,
  RubricScores,
  SathiAsk,
  SathiMessage,
  SessionSummary,
  SimScript,
  Teacher,
  TeacherDashboard,
  TestSummary,
  Topic,
} from '@/types'

export * from './accountMock'
export * from './adminMock'
export * from './checkMock'
export * from './liveMock'
export * from './reteachMock'
export { LIVE_SESSION_ID, PROCESSING_STAGES, type ProcessingProgress } from './simulated'

function summarizeSession(s: PracticeSession): SessionSummary {
  return {
    id: s.id,
    title: s.title,
    topic: s.topic,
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

export function readNotification(id: string): Promise<void> {
  const notice = notifications.find((n) => n.id === id)
  if (notice) notice.unread = false
  return respond(undefined)
}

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

/** Diagnostics in the current teacher's sections where this misconception was found. */
export const getBankSightings = (id: string): Promise<BankSighting[]> =>
  respond(
    diagnostics
      .filter((t) =>
        sections.some((s) => s.id === t.sectionId && s.teacherId === CURRENT_TEACHER_ID),
      )
      .map((t) => {
        const summary = summarizeTest(t)
        const holders = new Set(
          t.matches.filter((m) => m.misconceptionId === id).map((m) => m.studentId),
        )
        return {
          testId: t.id,
          title: t.title,
          sectionName: summary.sectionName,
          date: t.date,
          count: holders.size,
          studentCount: summary.studentCount,
        }
      })
      .filter((r) => r.count > 0)
      .sort((a, b) => b.date.localeCompare(a.date)),
  )

// ---------------------------------------------------------------- Check

export const getTests = (): Promise<TestSummary[]> =>
  respond(diagnostics.map(summarizeTest).sort((a, b) => b.date.localeCompare(a.date)))

export const getCheckResults = (testId: string): Promise<CheckResults> => {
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

/** The 10 printed questions for a topic, taken from that topic's diagnostic. */
export const getSheetQuestions = (topic: Topic): Promise<DiagnosticQuestion[]> => {
  const test = diagnostics.find((t) => t.topic === topic)
  return test ? respond(test.questions) : notFound('Diagnostic sheet', topic)
}

const confirmed = new Map<string, CheckResults>()

/** Takes the answer off the "needs your check" list. The demo's counts do not change. */
export async function confirmAnswer(
  testId: string,
  studentId: string,
  questionNumber: number,
  answer: string,
): Promise<CheckResults> {
  const before = confirmed.get(testId) ?? (await getCheckResults(testId))
  const here = (x: { studentId: string; questionNumber: number }) =>
    x.studentId === studentId && x.questionNumber === questionNumber
  const test = {
    ...before.test,
    answers: before.test.answers.map((a) =>
      here(a) ? { ...a, answer, confidence: 'high' as const } : a,
    ),
    lowConfidence: before.test.lowConfidence.filter((r) => !here(r)),
  }
  const after = { ...before, test }
  confirmed.set(testId, after)
  return after
}

// ---------------------------------------------------------------- Practise

export const getReadiness = (): Promise<ReadinessProgress> => respond(newTeacherReadiness)

export const getSessions = (): Promise<SessionSummary[]> =>
  respond(practiceSessions.map(summarizeSession).sort((a, b) => b.date.localeCompare(a.date)))

export const getPracticeProgress = (): Promise<PracticeProgress> => {
  const sorted = [...practiceSessions].sort((a, b) => a.date.localeCompare(b.date))
  const month = sorted.at(-1)?.date.slice(0, 7) ?? ''
  const items = sorted.flatMap((s) => s.coachScore.items)
  const keys = [...new Set(items.map((i) => i.key))]
  return respond({
    trend: sorted.map((s) => ({ date: s.date, overall: s.coachScore.overall })),
    minutesThisMonth: Math.round(
      sorted.filter((s) => s.date.startsWith(month)).reduce((t, s) => t + s.durationSec, 0) / 60,
    ),
    month,
    rubric: keys
      .map((key) => {
        const mine = items.filter((i) => i.key === key)
        return {
          key,
          label: mine[0].label,
          average: Math.round((mine.reduce((t, i) => t + i.score, 0) / mine.length) * 10) / 10,
        }
      })
      .sort((a, b) => b.average - a.average),
  })
}

export const getSimScript = (): Promise<SimScript> => respond(simScript)

export const getSession = (id: string): Promise<PracticeSession> => {
  if (id === LIVE_SESSION_ID)
    return respond(liveSessionFrom(practiceSessions.reduce((a, b) => (b.date > a.date ? b : a))))
  const session = practiceSessions.find((s) => s.id === id)
  return session ? respond(session) : notFound('Practice session', id)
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
          writtenNotes.get(s.id) ??
          shareNotes[s.mentorStatus === 'pending' ? 'pending' : 'reviewed'],
        commentCount: s.mentorComments.length,
      }))
      .sort((a, b) => b.sharedAt.localeCompare(a.sharedAt)),
  )

export const getMentor = (): Promise<Teacher> => respond(teachers.find((t) => t.role === 'mentor')!)

export const getMentorAgreement = (): Promise<MentorAgreement> => respond(mentorAgreement)

const writtenNotes = new Map<string, string>()

/** Simulated share: marks a past session as waiting for the mentor (in memory only). */
export function shareSessionWithMentor(sessionId: string, note = ''): Promise<true> {
  const session = practiceSessions.find((s) => s.id === sessionId)
  if (session?.mentorStatus === 'not-shared') {
    session.mentorStatus = 'pending'
    writtenNotes.set(sessionId, note)
  }
  return respond(true)
}

/** Saves the mentor's scores and pinned comments (one per transcript time) in memory. */
export function submitMentorReview(
  sessionId: string,
  scores: RubricScores,
  pins: { t: number; text: string }[],
): Promise<void> {
  const session = practiceSessions.find((s) => s.id === sessionId)
  if (!session) return notFound('Practice session', sessionId)
  const mentorId = teachers.find((t) => t.role === 'mentor')!.id
  const comments: MentorComment[] = [
    // Comments not tied to a moment are kept as they were.
    ...session.mentorComments.filter((c) => c.t === undefined),
    ...pins.map((p) => ({
      id: `mc-${sessionId}-${p.t}`,
      sessionId,
      keyMomentId: session.keyMoments.find((m) => m.t === p.t)?.id,
      t: p.t,
      mentorId,
      text: p.text,
      createdAt: new Date().toISOString(),
    })),
  ]
  const adjustments = session.coachScore.items
    .filter((i) => scores[i.key] !== i.score)
    .map((i) => ({ key: i.key, score: scores[i.key], reason: '' }))
  session.mentorStatus = 'reviewed'
  session.mentorComments = comments
  session.mentorScore = {
    sessionId,
    mentorId,
    agreesWithCoach: adjustments.length === 0,
    adjustments,
    overallNote: session.mentorScore?.overallNote ?? '',
  }
  return respond(undefined)
}

export const getPrincipalStats = (): Promise<PrincipalStats> => respond(principalStats)

/** The sample figures as a small CSV file. The real report comes from the API. */
export function exportSchoolReport(): Promise<Blob> {
  const { schoolName, misconceptionRates, monthlyTrend } = principalStats
  const rows = [
    ['School', `"${schoolName}"`],
    ['Class', 'Topic', 'Students with a misconception (%)'],
    ...misconceptionRates.map((r) => [r.sectionId, r.topic, r.rate]),
    ['Month', 'Students with a misconception (%)', 'Practice hours', 'Re-checks'],
    ...monthlyTrend.map((m) => [m.month, m.misconceptionRate, m.practiceHours, m.rechecksRun]),
  ]
  return respond(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }))
}

// ---------------------------------------------------------------- Dashboards

const round1 = (n: number) => Math.round(n * 10) / 10

export function getTeacherDashboard(): Promise<TeacherDashboard> {
  const sorted = [...practiceSessions].sort((a, b) => a.date.localeCompare(b.date))
  const scores = sorted.map((s) => s.coachScore.overall)
  const latestMonth = sorted[sorted.length - 1].date.slice(0, 7)
  const quietName = personas.find((p) => p.id === 'mitu')!.name.en
  return respond({
    sessionCount: sorted.length,
    practiceMinutes: Math.round(sorted.reduce((t, s) => t + s.durationSec, 0) / 60),
    averageScore: round1(scores.reduce((a, b) => a + b, 0) / scores.length),
    scoreDelta: round1(scores[scores.length - 1] - scores[scores.length - 2]),
    clearedThisMonth: rechecks
      .filter((r) => r.status === 'results-in' && r.date >= latestMonth)
      .flatMap((r) => r.results)
      .reduce((t, r) => t + r.before - r.after, 0),
    rubric: sorted[0].coachScore.items.map(({ key, label }) => ({ key, label })),
    rubricBySession: sorted.map((s, i) => ({
      session: `S${i + 1}`,
      date: s.date,
      scores: Object.fromEntries(s.coachScore.items.map((it) => [it.key, it.score])) as Record<
        RubricKey,
        number
      >,
    })),
    classTrend,
    moves: [...teachingMoves].sort((a, b) => b.worked / b.tried - a.worked / a.tried),
    quietShare: sorted.map((s, i) => {
      const questions = s.transcript.filter((t) => t.speaker === 'teacher' && t.en.includes('?'))
      return {
        session: `S${i + 1}`,
        questions: questions.length,
        toQuiet: questions.filter((t) => t.en.includes(quietName)).length,
      }
    }),
  })
}

export function getPrincipalSummary(): Promise<PrincipalSummary> {
  const { practiceHours, monthlyTrend, teacherCount, averageClearRate } = principalStats
  const fresh = practiceHours.filter((p) => p.isNewTeacher)
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  const first = monthlyTrend[0]
  const last = monthlyTrend[monthlyTrend.length - 1]
  return respond({
    activeTeachers: practiceHours.filter((p) => p.sessions > 0).length,
    teacherCount,
    newTeacherAvgHours: round1(avg(fresh.map((p) => p.hours))),
    newTeacherAvgSessions: round1(avg(fresh.map((p) => p.sessions))),
    targetSessions: NEW_TEACHER_TARGET_SESSIONS,
    targetHours: newTeacherReadiness.practiceMinutesGoal / 60,
    averageReduction: averageClearRate,
    rechecksCompleted: monthlyTrend.reduce((t, m) => t + m.rechecksRun, 0),
    trainedShare: Math.round(
      (practiceHours.filter((p) => p.sessions >= NEW_TEACHER_TARGET_SESSIONS).length /
        teacherCount) *
        100,
    ),
    ratesBefore: { month: first.month, rate: first.misconceptionRate },
    ratesAfter: { month: last.month, rate: last.misconceptionRate },
  })
}

// ---------------------------------------------------------------- Shikkhok Sathi

let messageSeq = 0

/**
 * Keyword-matched scripted reply (an exact suggested question always wins). Nothing is generated;
 * unknown questions get an honest fallback, and principals never see student-level answers.
 */
export const askSathi: (
  question: string,
  role: Role,
  options?: SathiAsk,
) => Promise<SathiMessage> = (question, role) => {
  const q = question.trim().toLowerCase()
  const best = sathiScripts
    .map((script) => ({
      script,
      hits:
        script.question.toLowerCase() === q
          ? Infinity
          : script.keywords.filter((k) => q.includes(k.toLowerCase())).length,
    }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)[0]?.script
  messageSeq += 1
  const id = `sathi-${messageSeq}`
  if (!best) return respond({ id, role: 'sathi', text: SATHI_FALLBACK })
  if (role === 'principal' && best.teacherOnly)
    return respond({ id, role: 'sathi', text: SATHI_PRINCIPAL_ONLY })
  const { answer, students, table, confirm, citations, actions } = best
  return respond({ id, role: 'sathi', text: answer, students, table, confirm, citations, actions })
}

export const getSathiSuggestions = (role: Role): Promise<string[]> =>
  respond(
    (role === 'principal' ? SATHI_SUGGESTED_PRINCIPAL : SATHI_SUGGESTED).map(
      (id) => sathiScripts.find((s) => s.id === id)?.question ?? id,
    ),
  )

export const getHelpSnippets = (): Promise<HelpSnippet[]> => respond(helpSnippets)
