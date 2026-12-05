import { CURRENT_TEACHER_ID, sections, teachers } from '@/data/classes'
import { NEW_TEACHER_TARGET_SESSIONS, classTrend, teachingMoves } from '@/data/dashboard'
import { diagnostics } from '@/data/diagnostics'
import { mentorAgreement } from '@/data/mentor'
import { misconceptionBank } from '@/data/misconceptionBank'
import { notifications } from '@/data/notifications'
import { personas } from '@/data/personas'
import { practiceSessions } from '@/data/practiceSessions'
import { principalStats } from '@/data/principal'
import { recheckQuestions, rechecks } from '@/data/rechecks'
import { reteachBangla, reteachPacks } from '@/data/reteachPacks'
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
import type {
  AppNotification,
  BankSighting,
  ClassSection,
  DiagnosticQuestion,
  DiagnosticTest,
  CheckResults,
  HelpSnippet,
  LiveRun,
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
  ProveResults,
  ReCheck,
  ReCheckDraft,
  ReCheckRow,
  ReteachPack,
  ReteachText,
  Role,
  RubricKey,
  RubricScores,
  SathiMessage,
  SessionSummary,
  SimScript,
  Teacher,
  TeacherDashboard,
  TestSummary,
  Topic,
} from '@/types'

/** Every call waits 300–900 ms so loading states are visible in the demo. */
function respond<T>(value: T): Promise<T> {
  // ?demoError=1 forces every call to fail so the error states can be shown in a demo.
  const fail = new URLSearchParams(window.location.search).has('demoError')
  return new Promise((resolve, reject) =>
    setTimeout(
      () => (fail ? reject(new Error('Sample data could not be loaded.')) : resolve(value)),
      300 + Math.random() * 600,
    ),
  )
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
    sheetsUploaded: test.sheetsUploaded,
    studentCount: section?.students.length ?? 0,
    averageScore: averageScore(test),
    topMisconceptionId: top?.[0],
    topMisconceptionTitle: misconceptionBank.find((b) => b.id === top?.[0])?.title.en,
    topMisconceptionCount: top?.[1] ?? 0,
    hasRecheck: Boolean(test.recheckId),
  }
}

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

export const getTest = (id: string): Promise<DiagnosticTest> => {
  const test = diagnostics.find((t) => t.id === id)
  return test ? respond(test) : notFound('Test', id)
}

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

export interface ProcessingProgress {
  percent: number
  stage: string
  processed: number
  total: number
}

export const PROCESSING_STAGES = [
  'Aligning pages (corner markers)',
  'Reading handwriting (2 reads per answer)',
  'Checking equivalent answers (2/4 = 1/2)',
  'Matching misconceptions',
]

/**
 * Pretends to read answer-sheet photos. Nothing leaves the browser: only the sheet count is used.
 * Resolves after about 4 seconds with the id of the demo results.
 */
export function simulateSheetProcessing(
  total: number,
  onProgress: (progress: ProcessingProgress) => void,
): Promise<{ testId: string; sheetsRead: number; lowConfidence: number }> {
  const steps = 20
  return new Promise((resolve) => {
    let step = 0
    const timer = setInterval(() => {
      step += 1
      const percent = Math.round((step / steps) * 100)
      onProgress({
        percent,
        stage:
          PROCESSING_STAGES[
            Math.min(
              PROCESSING_STAGES.length - 1,
              Math.floor((step - 1) / (steps / PROCESSING_STAGES.length)),
            )
          ],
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

/** Session id the live simulator hands to the feedback screen. */
export const LIVE_SESSION_ID = 's-new'

// shortcut: in-memory only, a page refresh on /feedback/s-new falls back to the latest mock session.
let liveRun: LiveRun | undefined

export const getSimScript = (): Promise<SimScript> => respond(simScript)

/** Stores the run so the feedback screen can replay it. Nothing leaves the browser. */
export function saveLiveRun(run: LiveRun): void {
  liveRun = run
}

/** The live run is scored with the most recent mock session's coach feedback. */
function liveSession(): PracticeSession {
  const latest = practiceSessions.reduce((a, b) => (b.date > a.date ? b : a))
  const fresh = {
    id: LIVE_SESSION_ID,
    date: new Date().toISOString().slice(0, 10),
    mentorStatus: 'not-shared' as const,
    mentorComments: [],
    mentorScore: undefined,
  }
  if (!liveRun) return { ...latest, ...fresh }
  const turnIds = new Set(liveRun.transcript.map((t) => t.id))
  return {
    ...latest,
    ...liveRun,
    ...fresh,
    keyMoments: latest.keyMoments.filter((k) => turnIds.has(k.turnId)),
  }
}

export const getSession = (id: string): Promise<PracticeSession> => {
  if (id === LIVE_SESSION_ID) return respond(liveSession())
  const session = practiceSessions.find((s) => s.id === id)
  return session ? respond(session) : notFound('Practice session', id)
}

// ---------------------------------------------------------------- Reteach and Prove

export const getReteachPack = (testId: string): Promise<ReteachPack> => {
  const pack = reteachPacks.find((p) => p.testId === testId)
  return pack ? respond(pack) : notFound('Reteach pack for test', testId)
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

export const RECHECK_STAGES = [
  'Aligning pages (corner markers)',
  'Reading handwriting (2 reads per answer)',
  'Comparing with the first diagnostic',
  'Measuring change per misconception',
]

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

export const getMentor = (): Promise<Teacher> => respond(teachers.find((t) => t.role === 'mentor')!)

export const getMentorAgreement = (): Promise<MentorAgreement> => respond(mentorAgreement)

/** Saves the mentor's scores and pinned comments (one per transcript time) in memory and marks the session reviewed. */
/** Simulated share: marks a past session as waiting for the mentor (in memory only). */
export function shareSessionWithMentor(sessionId: string): Promise<true> {
  const session = practiceSessions.find((s) => s.id === sessionId)
  if (session && session.mentorStatus === 'not-shared') session.mentorStatus = 'pending'
  return respond(true)
}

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
export function askSathi(question: string, role: Role): Promise<SathiMessage> {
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

export const getStudentName = (id: string): string | undefined =>
  allStudents.find((s) => s.id === id)?.name
