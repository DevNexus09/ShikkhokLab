import type { Misconception, Topic } from './bank'
import type { ClassSection, Student } from './school'

export interface PredictedWrongAnswer {
  misconceptionId: string
  answer: string
}

export interface DiagnosticQuestion {
  number: number
  prompt: string
  promptBn: string
  correctAnswer: string
  predicted: PredictedWrongAnswer[]
}

export type ReadConfidence = 'high' | 'low'

export interface StudentAnswer {
  studentId: string
  questionNumber: number
  answer: string
  correct: boolean
  confidence: ReadConfidence
}

export interface MatchEvidence {
  questionNumber: number
  studentAnswer: string
  predictedAnswer: string
}

export interface MisconceptionMatch {
  studentId: string
  misconceptionId: string
  /** strong = seen on 2+ questions; possible = seen once. */
  strength: 'strong' | 'possible'
  evidence: MatchEvidence[]
}

export interface LowConfidenceRead {
  studentId: string
  questionNumber: number
  readAs: string
  alternatives: string[]
  reason: string
  /** The photographed answer box can be shown. */
  hasPhoto?: boolean
}

export interface UnmatchedCluster {
  id: string
  questionNumber: number
  answer: string
  studentIds: string[]
  note: string
  suggestedName?: string
  /** The school's draft bank entry, once the teacher has named the pattern. */
  bankEntryId?: string
}

export type TestStatus = 'completed' | 'processing' | 'draft' | 'failed'

export interface DiagnosticTest {
  id: string
  title: string
  topic: Topic
  sectionId: string
  date: string
  status: TestStatus
  sheetsUploaded: number
  questions: DiagnosticQuestion[]
  answers: StudentAnswer[]
  matches: MisconceptionMatch[]
  lowConfidence: LowConfidenceRead[]
  unmatchedClusters: UnmatchedCluster[]
  recheckId?: string
  /** Set on a re-check's own sheets: the test it repeats. */
  recheckOf?: string
}

/** Lightweight row for lists. */
export interface TestSummary {
  id: string
  title: string
  topic: Topic
  sectionId: string
  sectionName: string
  date: string
  status: TestStatus
  sheetsUploaded: number
  studentCount: number
  averageScore: number
  topMisconceptionId?: string
  topMisconceptionTitle?: string
  topMisconceptionCount: number
  hasRecheck: boolean
}

export interface MisconceptionSummary {
  misconception: Misconception
  count: number
  students: Student[]
}

export interface CheckResults {
  test: DiagnosticTest
  section: ClassSection
  averageScore: number
  summary: MisconceptionSummary[]
  secureStudents: Student[]
}
