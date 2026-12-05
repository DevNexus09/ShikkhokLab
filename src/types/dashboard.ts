import type { RubricKey } from './practise'

export type TrendSource = 'diagnostic' | 're-check' | 'exit slips'

/** % of a section holding at least one fractions misconception in a given week. */
export interface ClassTrendPoint {
  week: string
  section: string
  rate: number
  source: TrendSource
}

export interface MoveStat {
  id: string
  label: string
  tried: number
  /** Tries after which a simulated student moved towards clearing. */
  worked: number
}

export interface TeacherDashboard {
  sessionCount: number
  practiceMinutes: number
  averageScore: number
  /** Latest session minus the one before. */
  scoreDelta: number
  clearedThisMonth: number
  rubric: { key: RubricKey; label: string }[]
  rubricBySession: { session: string; date: string; scores: Record<RubricKey, number> }[]
  classTrend: ClassTrendPoint[]
  moves: MoveStat[]
  /** Teacher questions per session, and how many named a quiet student. */
  quietShare: { session: string; toQuiet: number; questions: number }[]
}

export interface PrincipalSummary {
  activeTeachers: number
  teacherCount: number
  newTeacherAvgHours: number
  newTeacherAvgSessions: number
  targetSessions: number
  targetHours: number
  averageReduction: number
  rechecksCompleted: number
  trainedShare: number
  ratesBefore: { month: string; rate: number }
  ratesAfter: { month: string; rate: number }
}
