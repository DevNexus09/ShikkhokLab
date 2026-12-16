export interface StudentGroup {
  id: string
  name: string
  /** null = the "secure" group with no misconception detected. */
  misconceptionId: string | null
  studentIds: string[]
  focus: string
  activity: string
}

export interface GroupTask {
  /** null = the whole class. */
  groupId: string | null
  task: string
}

export interface LessonPlanStep {
  id: string
  startMin: number
  endMin: number
  title: string
  /** The teaching move this step is built on. */
  move: string
  description: string
  teacherSays?: string
  tasks: GroupTask[]
  materials: string[]
}

export interface WorksheetItem {
  prompt: string
  answer: string
  /** The answer could not be checked by code: the teacher has to. */
  needsReview?: boolean
}

export interface Worksheet {
  id: string
  groupId: string
  title: string
  instructions: string
  items: WorksheetItem[]
  /** Only the secure group gets a stretch task. */
  stretch?: WorksheetItem
}

/** The parts of a pack that "Ask Sathi to rewrite" swaps for simple Bangla. */
export interface ReteachText {
  lessonPlan: LessonPlanStep[]
  groups: Record<string, { focus: string; activity: string }>
  worksheets: Record<string, { title: string; instructions: string }>
}

export interface ReteachPack {
  id: string
  testId: string
  title: string
  createdAt: string
  groups: StudentGroup[]
  lessonPlan: LessonPlanStep[]
  worksheets: Worksheet[]
}

export interface PackStatus {
  status: 'none' | 'generating' | 'ready' | 'failed'
}

/** What a teacher can change in a pack by hand. */
export interface PackEdit {
  lessonPlan?: LessonPlanStep[]
  worksheets?: Worksheet[]
}
