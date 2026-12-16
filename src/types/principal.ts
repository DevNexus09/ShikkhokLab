import type { Topic } from './bank'

export interface SectionTopicRate {
  sectionId: string
  /** Left out when the id already reads like "7A". */
  sectionName?: string
  classLevel: number
  topic: Topic
  /** % of students holding at least one misconception in this topic. */
  rate: number
}

export interface PracticeHours {
  teacherId: string
  teacherName: string
  isNewTeacher: boolean
  hours: number
  sessions: number
}

export interface MonthlyTrend {
  month: string
  misconceptionRate: number
  practiceHours: number
  rechecksRun: number
}

export interface PrincipalStats {
  schoolName: string
  teacherCount: number
  sectionCount: number
  studentCount: number
  testsThisTerm: number
  averageClearRate: number
  misconceptionRates: SectionTopicRate[]
  practiceHours: PracticeHours[]
  monthlyTrend: MonthlyTrend[]
  topMisconceptions: { misconceptionId: string; sectionsSeen: number }[]
}
