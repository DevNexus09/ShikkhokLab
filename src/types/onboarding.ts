import type { Topic } from './bank'
import type { Role } from './school'

export interface OnboardingClass {
  id: string
  /** 6, 7 or 8. */
  classLevel: number
  section: string
  students: number
}

export interface OnboardingDraft {
  role: Role
  school: string
  years: string
  classes: OnboardingClass[]
  noClassYet: boolean
  topics: Topic[]
}
