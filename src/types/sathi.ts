export interface SathiAction {
  label: string
  to: string
}

export interface SathiCitation {
  label: string
  to?: string
}

export interface SathiMessage {
  id: string
  role: 'user' | 'sathi'
  text: string
  citations?: SathiCitation[]
  actions?: SathiAction[]
}

export interface SathiScript {
  id: string
  question: string
  keywords: string[]
  answer: string
  citations: SathiCitation[]
  actions: SathiAction[]
}

export interface HelpSnippet {
  id: string
  title: string
  body: string
  keywords: string[]
}
