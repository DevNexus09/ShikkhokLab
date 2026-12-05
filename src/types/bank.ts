export type Topic = 'fractions' | 'decimals' | 'ratio'

/** Text shown in both languages. */
export interface Bilingual {
  en: string
  bn: string
}

export type TeachingMoveKind =
  | 'concrete-model'
  | 'counter-example'
  | 'student-explains'
  | 'number-line'
  | 'estimation'
  | 'peer-discussion'

export interface TeachingMove {
  kind: TeachingMoveKind
  title: string
  description: string
  /** What the teacher might actually say or do. */
  example: string
}

export interface NctbLink {
  classLevel: 7
  chapter: string
  learningOutcome: string
}

/** How a simulated student holding this misconception behaves. */
export interface AiStudentBehaviour {
  says: Bilingual
  insistsWhen: string
  convincedBy: string
}

export interface Misconception {
  id: string
  title: Bilingual
  topic: Topic
  description: string
  /** Plain-words rule used to spot it on an answer sheet. */
  detectionRule: string
  exampleItem: string
  exampleWrongAnswer: string
  exampleCorrectAnswer: string
  aiBehaviour: AiStudentBehaviour
  clearingMoves: TeachingMove[]
  nctb: NctbLink
  /** % of Class 7 sections in the shared bank where it has been seen. */
  prevalence: number
}

/** One of the teacher's diagnostics where a bank entry turned up. */
export interface BankSighting {
  testId: string
  title: string
  sectionName: string
  date: string
  count: number
  studentCount: number
}
