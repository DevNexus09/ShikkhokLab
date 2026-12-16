import type { Bilingual, Topic } from './bank'
import type { PersonaId } from './persona'

export type Speaker = 'teacher' | PersonaId

export interface TranscriptTurn {
  id: string
  /** Seconds from the start of the session. */
  t: number
  speaker: Speaker
  bn: string
  en: string
  misconceptionId?: string
}

export type KnowledgeChange = 'surfaced' | 'reinforced' | 'wavering' | 'cleared'

export interface KnowledgeStateEvent {
  t: number
  personaId: PersonaId
  misconceptionId: string
  change: KnowledgeChange
  cause: string
}

export type RubricKey = 'questions' | 'inclusion' | 'cleared' | 'checking' | 'clarity'

export interface RubricEvidence {
  t: number
  quote: string
}

export interface RubricItem {
  key: RubricKey
  label: string
  score: 1 | 2 | 3 | 4 | 5
  comment: string
  evidence: RubricEvidence[]
}

export interface CoachScore {
  /** Average of the five items, one decimal place. */
  overall: number
  items: RubricItem[]
  strength: string
  nextStep: string
}

export type KeyMomentType = 'breakthrough' | 'missed-chance' | 'good-question' | 'left-out'

export interface KeyMoment {
  id: string
  t: number
  type: KeyMomentType
  title: string
  description: string
  turnId: string
}

export interface MentorComment {
  id: string
  sessionId: string
  keyMomentId?: string
  t?: number
  mentorId: string
  text: string
  createdAt: string
}

export interface MentorScore {
  sessionId: string
  mentorId: string
  agreesWithCoach: boolean
  adjustments: { key: RubricKey; score: RubricItem['score']; reason: string }[]
  overallNote: string
}

export type MentorStatus = 'not-shared' | 'pending' | 'reviewed'

export interface PracticeSession {
  id: string
  title: string
  topic: Topic
  misconceptionIds: string[]
  /** Absent for a lesson that was not started from a test. */
  basedOnTestId?: string
  teacherId: string
  date: string
  durationSec: number
  mode: 'voice' | 'text'
  personaIds: PersonaId[]
  transcript: TranscriptTurn[]
  knowledgeEvents: KnowledgeStateEvent[]
  coachScore: CoachScore
  keyMoments: KeyMoment[]
  mentorStatus: MentorStatus
  mentorComments: MentorComment[]
  mentorScore?: MentorScore
}

export interface SessionSummary {
  id: string
  title: string
  topic: Topic
  date: string
  durationSec: number
  mode: 'voice' | 'text'
  overall: number
  misconceptionIds: string[]
  clearedCount: number
  mentorStatus: MentorStatus
}

export interface PracticeProgress {
  /** Oldest first. */
  trend: { date: string; overall: number }[]
  /** Minutes rehearsed in the month of the latest session. */
  minutesThisMonth: number
  month: string
  /** Average score per rubric area across all sessions, best first. */
  rubric: { key: RubricKey; label: string; average: number }[]
}

export interface MentorInboxItem {
  session: SessionSummary
  teacherName: string
  sharedAt: string
  note: string
  commentCount: number
}

/** How closely a mentor's rubric scores match the AI coach's. */
export interface MentorAgreement {
  percent: number
  reviews: number
  /** Agreement % by month, oldest first. */
  trend: { month: string; percent: number }[]
}

export type RubricScores = Record<RubricKey, RubricItem['score']>

/** New teacher's rehearsal progress toward their first real class. */
export interface ReadinessProgress {
  practiceMinutesThisMonth: number
  practiceMinutesGoal: number
  /** Coach overall score per session, oldest first (1 to 5). */
  scores: number[]
  readyAt: number
}

// ---------------------------------------------------------------- Live classroom simulator

export type KnowledgeState = 'holds' | 'wavering' | 'cleared'

export type ClassMove = 'ask-mitu' | 'model' | 'counter' | 'explain' | 'check'

/** What a simulated student can say; the engine picks a cue, the script supplies the line. */
export type SimCue =
  | 'holds'
  | 'stubborn'
  | 'wavering'
  | 'breakthrough'
  | 'correct'
  | 'why'
  | 'joke'
  | 'guess'
  | 'repeat'

export interface TeacherLine {
  bn: string
  en: string
  move?: ClassMove
}

export interface SimScript {
  lines: Record<PersonaId, Partial<Record<SimCue, Bilingual[]>>>
  /** Teacher line per teaching-move chip. `{name}` is replaced with a student's Bangla name. */
  moves: Record<ClassMove, TeacherLine>
  /** Phrases the fake live transcription "hears" when the mic is tapped. */
  spoken: TeacherLine[]
  /** Demo autopilot: teacher lines at seconds from when autopilot starts. */
  autopilot: (TeacherLine & { at: number })[]
}

/** A finished live run, handed to the coach feedback screen. */
export interface LiveRun {
  durationSec: number
  mode: 'voice' | 'text'
  transcript: TranscriptTurn[]
  knowledgeEvents: KnowledgeStateEvent[]
}
