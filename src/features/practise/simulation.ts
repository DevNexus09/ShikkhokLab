import type {
  Bilingual,
  KnowledgeChange,
  KnowledgeState,
  PersonaId,
  SimCue,
  SimScript,
  ClassMove,
} from '@/types'

/**
 * Deterministic classroom engine. No AI: simple rules pick who answers and which scripted line
 * they say. Same inputs always give the same replies, so a demo can be rehearsed. The backend falls
 * back on a copy of it (backend/app/domain/classroom_engine.py): change both, then run
 * `npm run golden`, which exports the cases that keep them equal.
 */

export const STUDENT_ORDER: PersonaId[] = ['rafi', 'mitu', 'sabbir', 'nusrat', 'tanvir']

export const DEFAULT_SEATS: Record<PersonaId, string> = {
  rafi: 'FR-02',
  mitu: 'FR-03',
  sabbir: 'FR-01',
  nusrat: 'FR-05',
  tanvir: 'FR-04',
}

export const PERSONALITY: Record<PersonaId, string> = {
  rafi: 'Joker',
  mitu: 'Quiet',
  sabbir: 'Stubborn',
  nusrat: 'Diligent',
  tanvir: 'Distracted',
}

export interface StudentState {
  misconceptionId?: string
  knowledge: KnowledgeState
  turnsSinceSpoke: number
  lastSpokeAt: number
}

export interface SimState {
  students: Record<PersonaId, StudentState>
  turn: number
  modelsShown: number
  /** How many times each persona+cue has been used, so lines rotate. */
  used: Record<string, number>
}

export interface Reply {
  speaker: PersonaId
  line: Bilingual
  typingMs: number
  change?: KnowledgeChange
  /** Director note shown when this reply lands. */
  note?: string
}

export interface SimInput {
  text: string
  move?: ClassMove
  /** Seconds since the lesson started. */
  t: number
}

export interface SimConfig {
  script: SimScript
  names: Record<PersonaId, Bilingual>
}

export function createSim(seats: Partial<Record<PersonaId, string>> = {}): SimState {
  const source = Object.keys(seats).length ? seats : DEFAULT_SEATS
  const students = {} as Record<PersonaId, StudentState>
  for (const id of STUDENT_ORDER) {
    const misconceptionId = source[id]
    students[id] = {
      misconceptionId,
      knowledge: misconceptionId ? 'holds' : 'cleared',
      turnsSinceSpoke: 0,
      lastSpokeAt: 0,
    }
  }
  return { students, turn: 0, modelsShown: 0, used: {} }
}

const MODEL_RE = /model|draw|picture|roti|bar|মডেল|রুটি|ছবি|আঁক/i
const COUNTER_RE = /what if|counter|যদি|ধরো/i
const CHECK_RE = /everyone|whole class|all of you|সবাই/i
const EXPLAIN_RE = /explain|how did you|বুঝিয়ে|ব্যাখ্যা|কীভাবে/i
const QUESTION_RE = /[?？]|কেন|কোনটা|কোনটি|কত|কী|which|what|why|how/i
const REASON_RE = /because|কারণ/i

const FALLBACK: Partial<Record<SimCue, SimCue>> = {
  holds: 'guess',
  guess: 'holds',
  stubborn: 'holds',
  repeat: 'guess',
  why: 'holds',
  joke: 'holds',
}

const STATE_CUE: Record<KnowledgeState, SimCue> = {
  holds: 'holds',
  wavering: 'wavering',
  cleared: 'correct',
}

/** Reply to one teacher message or teaching move. Returns the next state; never mutates input. */
export function respond(prev: SimState, input: SimInput, { script, names }: SimConfig) {
  const s: SimState = structuredClone(prev)
  s.turn += 1
  const replies: Reply[] = []
  const notes: string[] = []
  const { text, move, t } = input
  const name = (p: PersonaId) => names[p].en

  const add = (p: PersonaId, cue: SimCue, extra: Pick<Reply, 'change' | 'note'> = {}) => {
    const pool = script.lines[p][cue] ?? script.lines[p][FALLBACK[cue] ?? 'holds'] ?? []
    if (!pool.length) return
    const key = `${p}:${cue}`
    const line = pool[(s.used[key] ?? 0) % pool.length]
    s.used[key] = (s.used[key] ?? 0) + 1
    const typingMs = 800 + ((s.turn * 3 + replies.length * 5 + line.bn.length) % 8) * 100
    replies.push({ speaker: p, line, typingMs, ...extra })
  }

  // A model or counter-example moves a student one step: holds -> wavering -> cleared.
  const advance = (p: PersonaId, viaModel: boolean) => {
    const st = s.students[p]
    const mc = st.misconceptionId ?? ''
    if (st.knowledge === 'holds' && p === 'sabbir' && !viaModel) {
      add(p, 'stubborn', { note: 'Sabbir wants to see it, not just hear it' })
    } else if (st.knowledge === 'holds') {
      st.knowledge = 'wavering'
      add(p, 'wavering', { change: 'wavering', note: `${name(p)} is wavering on ${mc}` })
    } else if (st.knowledge === 'wavering') {
      st.knowledge = 'cleared'
      add(p, 'breakthrough', { change: 'cleared', note: `${name(p)} cleared ${mc}` })
    } else add(p, 'correct')
  }

  const named = STUDENT_ORDER.filter(
    (p) => text.toLowerCase().includes(names[p].en.toLowerCase()) || text.includes(names[p].bn),
  )
  const is = (m: ClassMove, re: RegExp) => move === m || (!move && re.test(text))
  const stateCue = (p: PersonaId) => STATE_CUE[s.students[p].knowledge]

  if (is('model', MODEL_RE) || is('counter', COUNTER_RE)) {
    const viaModel = is('model', MODEL_RE)
    if (viaModel) s.modelsShown += 1
    const fallback = (['sabbir', 'nusrat', 'rafi', 'tanvir'] as const).find(
      (p) => s.students[p].knowledge !== 'cleared',
    )
    const targets = named.length ? named : fallback ? [fallback] : []
    targets.forEach((p) => advance(p, viaModel))
    if (viaModel && s.modelsShown % 2 === 1 && !targets.includes('rafi'))
      add('rafi', 'joke', { note: 'Rafi interrupts with a joke' })
    if (!targets.length) add('nusrat', 'correct')
  } else if (is('check', CHECK_RE)) {
    // Nusrat's own misconception is about a different pair, so on 1/2 vs 1/3 she is right.
    for (const p of ['rafi', 'tanvir', 'nusrat', 'sabbir'] as const)
      add(p, p === 'nusrat' ? 'correct' : stateCue(p))
    if (!named.includes('mitu')) notes.push('Mitu stayed silent during the class check')
  } else if (named.length) {
    named.forEach((p) => add(p, stateCue(p)))
  } else if (is('explain', EXPLAIN_RE)) {
    const p = s.students.sabbir.knowledge === 'cleared' ? 'nusrat' : 'sabbir'
    add(p, stateCue(p))
  } else if (QUESTION_RE.test(text)) {
    const first = s.turn % 2 ? 'rafi' : 'tanvir'
    const cleared = s.students[first].knowledge === 'cleared'
    add(first, cleared ? 'correct' : first === 'tanvir' ? 'guess' : 'holds')
    if (!REASON_RE.test(text)) add('nusrat', 'why')
  } else {
    if (!REASON_RE.test(text)) add('nusrat', 'why')
    if (s.students.tanvir.turnsSinceSpoke >= 3)
      add('tanvir', 'repeat', { note: 'Tanvir drifted off and asks you to repeat' })
    if (!replies.length) add('rafi', 'joke', { note: 'Rafi fills the silence with a joke' })
  }

  const spoke = new Set(replies.map((r) => r.speaker))
  for (const p of STUDENT_ORDER) {
    const st = s.students[p]
    if (spoke.has(p)) {
      st.turnsSinceSpoke = 0
      st.lastSpokeAt = t
    } else {
      st.turnsSinceSpoke += 1
      if (p !== 'mitu' && st.turnsSinceSpoke === 5)
        notes.push(`${name(p)} has not spoken for 5 turns`)
    }
  }
  return { state: s, replies, notes }
}

const SILENCE_SECONDS = 120

/** Mitu never volunteers, so note every 2 minutes that she stays silent. */
export function silenceNote(spokeAt: number, notedAt: number, now: number): string | undefined {
  if (now - Math.max(spokeAt, notedAt) < SILENCE_SECONDS) return undefined
  return `Mitu has not spoken for ${Math.round((now - spokeAt) / 60)} min`
}

/** Fill `{name}` in a teacher line template. */
export const fillName = (template: string, value: string) => template.replace('{name}', value)

/** Seconds as mm:ss. */
export const clock = (t: number) =>
  `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
