import type { Role } from './school'

/** The platform admin console: our own staff, about every school. Dates are ISO strings. */
export interface AdminSchool {
  id: string
  name: string
  createdAt: string
  closedAt?: string
  users: number
  students: number
  consentSignedBy?: string
  consentSignedAt?: string
  monthSpentUsd: number
  monthBudgetUsd: number
  /** Off: practice lessons go on in text. */
  voicePractice: boolean
  aiSathi: boolean
}

export type AdminSchoolPatch = Partial<
  Pick<AdminSchool, 'monthBudgetUsd' | 'voicePractice' | 'aiSathi'>
>

/** The figures the pilot is judged by (docs/pilot/README.md). */
export interface PilotSchool {
  id: string
  name: string
  teachers: number
  activeThisWeek: number
  /** Teachers who took one test through Check, Practise, Teach and Prove. */
  finishedALoop: number
  /** Before minus after, over every re-check. */
  misconceptionsCleared: number
  /** In the last 30 days. */
  newTeacherMinutes: number
  /** In the last 30 days. */
  aiUsdPerTeacher: number
}

export type FeedbackStatus = 'new' | 'in-progress' | 'done'

export interface FeedbackReport {
  id: string
  school: string
  user: string
  /** Missing: they have left the school. */
  role?: Role
  page: string
  version: string
  note: string
  hasScreenshot: boolean
  status: FeedbackStatus
  createdAt: string
}

export interface AdminUser {
  id: string
  name: string
  role: Role
  isAdmin: boolean
  joinedAt: string
}

export interface JobsOverview {
  /** Promises about background work that are not kept right now. */
  missed: string[]
  waiting: { task: string; waiting: number; oldestSeconds: number }[]
  times: { task: string; p95Seconds: number }[]
  failed: { id: number; task: string; about: string; attempts: number; failedAt?: string }[]
}

export interface SpendRow {
  day: string
  schoolId: string
  school: string
  feature: string
  calls: number
  usd: number
}
