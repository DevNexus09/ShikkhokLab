import type { DiagnosticQuestion } from './find'

export interface ReCheckResult {
  misconceptionId: string
  before: number
  after: number
  clearedStudentIds: string[]
  stillHoldingStudentIds: string[]
}

export interface ReCheck {
  id: string
  testId: string
  date: string
  questions: DiagnosticQuestion[]
  studentsChecked: number
  averageScoreBefore: number
  averageScoreAfter: number
  results: ReCheckResult[]
}
