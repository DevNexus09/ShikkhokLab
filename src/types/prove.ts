import type { Misconception } from './bank'
import type { DiagnosticQuestion, TestSummary } from './check'
import type { ClassSection, Student } from './school'

export interface ReCheckResult {
  misconceptionId: string
  before: number
  after: number
  clearedStudentIds: string[]
  /** Everyone holding it after the re-check, including newStudentIds. */
  stillHoldingStudentIds: string[]
  /** Held it after the re-check but not on the original diagnostic. */
  newStudentIds: string[]
}

export type ReCheckStatus = 'not-printed' | 'printed' | 'results-in'

export interface ReCheck {
  id: string
  testId: string
  /** The test its own sheets are printed and read as, once it has been created. */
  sheetsId?: string
  date: string
  status: ReCheckStatus
  questions: DiagnosticQuestion[]
  studentsChecked: number
  averageScoreBefore: number
  averageScoreAfter: number
  results: ReCheckResult[]
}

export interface ReCheckRow {
  recheck: ReCheck
  test: TestSummary
}

/** What the "Create a re-check" flow previews for one original test. */
export interface ReCheckDraft {
  test: TestSummary
  section: ClassSection
  misconceptions: Misconception[]
  questions: DiagnosticQuestion[]
}

export type MovementStatus = 'cleared' | 'still' | 'new'

export interface StudentMovement {
  student: Student
  misconceptionId: string
  status: MovementStatus
}

export interface ProveResults {
  recheck: ReCheck
  test: TestSummary
  misconceptions: Misconception[]
  movements: StudentMovement[]
}
