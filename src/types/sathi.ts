export interface SathiAction {
  label: string
  to: string
  /** Router state for the target page, e.g. classroom launch settings. */
  state?: Record<string, string>
}

export interface SathiCitation {
  label: string
  to?: string
}

export interface SathiTable {
  columns: string[]
  rows: string[][]
}

/** An action Sathi proposes; nothing happens until the teacher confirms. */
export interface SathiConfirm {
  prompt: string
  working: string
  done: string
  action: SathiAction
}

export interface SathiMessage {
  id: string
  role: 'user' | 'sathi'
  text: string
  students?: string[]
  table?: SathiTable
  confirm?: SathiConfirm
  citations?: SathiCitation[]
  actions?: SathiAction[]
}

export interface SathiScript {
  id: string
  question: string
  keywords: string[]
  answer: string
  /** Names or teacher-only data: principals get a school-level-only reply instead. */
  teacherOnly?: boolean
  students?: string[]
  table?: SathiTable
  confirm?: SathiConfirm
  citations: SathiCitation[]
  actions: SathiAction[]
}

export interface HelpSnippet {
  id: string
  title: string
  body: string
  keywords: string[]
}
