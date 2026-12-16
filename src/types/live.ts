import type { Topic } from './bank'
import type { PersonaId } from './persona'
import type { ClassMove, KnowledgeStateEvent, TeacherLine, TranscriptTurn } from './practise'

export type Difficulty = 'cooperative' | 'typical' | 'difficult'

/** How long a lesson is meant to take. */
export type Minutes = 5 | 10 | 15

/** live: being taught. pending: the coach is marking it. */
export type CoachStatus = 'live' | 'pending' | 'ready' | 'failed'

/** Persona id -> the misconception that student holds. */
export type Seats = Partial<Record<PersonaId, string>>

export interface NewLesson {
  topic: Topic
  seats: Seats
  mode: 'voice' | 'text'
  difficulty: Difficulty
  minutes: Minutes
  basedOnTestId?: string
}

export interface Lesson {
  id: string
  topic: Topic
  seats: Seats
  mode: 'voice' | 'text'
  /** How long the teacher plans to teach. */
  minutes: Minutes
  coachStatus: CoachStatus
  /** When the lesson is not quite what was asked for, e.g. text because the AI budget is used up. */
  notice?: string
}

/** A student's answer, with how long they seem to think first. */
export interface StudentReply {
  turn: TranscriptTurn
  typingMs: number
  event?: KnowledgeStateEvent
  note?: string
}

/** What a classroom tells the screen. The same in the offline demo and with the real AI class. */
export interface ClassroomEvents {
  /** Where the lesson stands; again after every reconnect. */
  onReady: (now: {
    elapsed: number
    turns: TranscriptTurn[]
    events: KnowledgeStateEvent[]
  }) => void
  /** What the microphone has caught so far. */
  onHeard: (text: string) => void
  /** Comes twice with the same turn id: at once, and when the class has made up its mind. */
  onTeacherTurn: (turn: TranscriptTurn, move: ClassMove | undefined, answered: boolean) => void
  onReply: (reply: StudentReply) => void
  onNote: (text: string) => void
  /** Something went wrong, but the lesson goes on. */
  onTrouble: (message: string) => void
  onConnection: (state: 'open' | 'lost' | 'closed', why?: string) => void
}

export interface Classroom {
  say: (line: TeacherLine) => void
  startListening: () => void
  stopListening: () => void
  leave: () => void
}
