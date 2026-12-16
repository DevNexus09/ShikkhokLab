/** The live classroom in the offline demo: scripted students, no microphone, nothing sent. */
import { personas } from '@/data/personas'
import { simScript } from '@/data/simScript'
import { createSim, DEFAULT_SEATS, respond, type SimConfig } from '@/features/practise/simulation'
import type {
  ClassMove,
  Classroom,
  ClassroomEvents,
  CoachStatus,
  Lesson,
  LiveRun,
  NewLesson,
} from '@/types'
import { LIVE_SESSION_ID, saveLiveRun } from './simulated'

/** Whether lessons use the real microphone and are saved. The demo types out a scripted line. */
export const REAL_LESSONS: boolean = false

const DELAY_MS = 300
const REVIEW_MS = 2000
const PAUSE_MS = 700 // between two students
const wait = <T>(value: T, ms = DELAY_MS): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms))

const CAUSE: Record<ClassMove, string> = {
  'ask-mitu': 'Asked Mitu by name',
  model: 'Concrete model',
  counter: 'Counter-example',
  explain: 'Asked to explain',
  check: 'Whole-class check',
}

let current: Lesson = {
  id: 'new',
  topic: 'fractions',
  seats: DEFAULT_SEATS,
  mode: 'voice',
  minutes: 10,
  coachStatus: 'live',
}

export function startLesson({ topic, seats, mode, minutes }: NewLesson): Promise<Lesson> {
  current = { ...current, topic, seats, mode, minutes }
  return wait(current)
}
export const getLesson: (lessonId: string) => Promise<Lesson> = () => wait(current)

export function openClassroom(lesson: Lesson, on: ClassroomEvents): Classroom {
  const startedAt = Date.now()
  const config: SimConfig = {
    script: simScript,
    names: Object.fromEntries(personas.map((p) => [p.id, p.name])) as SimConfig['names'],
  }
  let sim = createSim(lesson.seats)
  let count = 0
  const turnId = () => `live-${count++}`
  on.onReady({ elapsed: 0, turns: [], events: [] })

  return {
    say: (line) => {
      let t = Math.floor((Date.now() - startedAt) / 1000)
      const text = line.bn === line.en ? line.bn : `${line.bn} ${line.en}`
      const { state, replies, notes } = respond(sim, { text, move: line.move, t }, config)
      sim = state
      const turn = { id: turnId(), t, speaker: 'teacher' as const, bn: line.bn, en: line.en }
      on.onTeacherTurn(turn, line.move, true)
      notes.forEach(on.onNote)
      for (const { speaker, line: said, typingMs, change, note } of replies) {
        t += Math.round((typingMs + PAUSE_MS) / 1000)
        const misconceptionId = sim.students[speaker].misconceptionId ?? ''
        const cause = line.move ? CAUSE[line.move] : 'Teacher prompt'
        on.onReply({
          turn: { id: turnId(), t, speaker, ...said },
          typingMs,
          event: change && { t, personaId: speaker, misconceptionId, change, cause },
          note,
        })
      }
    },
    startListening: () => {},
    stopListening: () => {},
    leave: () => {},
  }
}

/** Returns the id to show feedback for. */
export async function endLesson(_lessonId: string, run?: LiveRun): Promise<string> {
  if (run) saveLiveRun(run)
  return wait(LIVE_SESSION_ID, REVIEW_MS)
}

export const waitForMarks: (
  sessionId: string,
  onPending: () => void,
) => Promise<CoachStatus> = () => Promise.resolve('ready')
