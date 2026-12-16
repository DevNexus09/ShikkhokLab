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

/** What the app does once the teacher confirms. The server only proposes it. */
export interface SathiRun {
  task: 'share_session' | 'create_recheck' | 'generate_pack'
  /** Of the session or test. */
  id: string
}

/** An action Sathi proposes; nothing happens until the teacher confirms. */
export interface SathiConfirm {
  prompt: string
  working: string
  done: string
  action: SathiAction
  /** Left out in the sample school, where nothing is really done. */
  run?: SathiRun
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

/** One server-sent piece of an answer (see SathiEvent in the API). */
export interface SathiEvent {
  type: 'text' | 'looking' | 'message' | 'error'
  text?: string
  message?: SathiMessage
}

export interface SathiAsk {
  /** The conversation so far. It is kept in this browser only. */
  history?: SathiMessage[]
  /** The answer so far, each time more of it arrives. */
  onText?: (text: string) => void
}
