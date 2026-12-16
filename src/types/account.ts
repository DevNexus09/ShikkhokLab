import type { Topic } from './bank'
import type { Role, Teacher } from './school'

export interface Preferences {
  practiceMode: 'voice' | 'text'
  rollOnly: boolean
  autoShare: boolean
  notifyMentor: boolean
  notifyRecheck: boolean
  notifyWeekly: boolean
  notifySms: boolean
  topics: Topic[]
}

/** The signed-in person. Before onboarding, role and school are what they typed at sign-up. */
export interface Account extends Teacher {
  email?: string
  /** Password reset by email works only once this is true. */
  emailVerified: boolean
  phone?: string
  onboarded: boolean
  /** May change school settings and record consent, on top of what the role allows. */
  isAdmin: boolean
  isDemo: boolean
  /** Our own staff: may open /app/admin. */
  isPlatformAdmin: boolean
  preferences: Preferences
  deletePhotosAfterDays: number
  consentSignedBy?: string
  /** Optional: the school lets us keep answer boxes to check how well the app reads. */
  qualityConsentSignedBy?: string
}

export interface SignupValues {
  name: string
  email: string
  phone: string
  school: string
  role: Role
  password: string
}

export type ProfilePatch = Partial<Pick<Teacher, 'name' | 'nameBn' | 'subject' | 'yearsTeaching'>>

export interface SchoolSettingsPatch {
  name?: string
  deletePhotosAfterDays?: 1 | 7 | 30
}

/** Returned when an SMS code is sent; must come back with the code. */
export interface OtpChallenge {
  challengeId: string
}

export interface NewSection {
  classLevel: number
  section: string
  students: number
}

export interface ImportRow {
  line: number
  roll: string
  name: string
  nameBn: string
  status: 'new' | 'update' | 'error'
  error?: string
}

export interface ImportResult {
  rows: ImportRow[]
  saved: boolean
}
