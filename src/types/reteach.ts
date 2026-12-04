export interface StudentGroup {
  id: string
  name: string
  /** null = the "secure" group with no misconception detected. */
  misconceptionId: string | null
  studentIds: string[]
  focus: string
  activity: string
}

export interface LessonPlanStep {
  startMin: number
  durationMin: number
  title: string
  description: string
  teacherSays?: string
  groupIds?: string[]
  materials?: string[]
}

export interface WorksheetItem {
  prompt: string
  answer: string
}

export interface Worksheet {
  id: string
  groupId: string
  title: string
  instructions: string
  items: WorksheetItem[]
  stretch: WorksheetItem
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
