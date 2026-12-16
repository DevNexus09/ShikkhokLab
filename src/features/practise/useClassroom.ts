import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from '@/context/useToast'
import { openClassroom, REAL_LESSONS } from '@/services/api'
import type {
  Bilingual,
  Classroom,
  KnowledgeState,
  KnowledgeStateEvent,
  Lesson,
  LiveRun,
  PersonaId,
  SimScript,
  StudentReply,
  TeacherLine,
  TranscriptTurn,
} from '@/types'
import { silenceNote, STUDENT_ORDER } from './simulation'

export interface DirectorNote {
  t: number
  text: string
}

export interface ListeningState {
  heard: string
  /** The scripted line being typed out; absent when a real microphone is listening. */
  line?: TeacherLine
}

export interface ConnectionState {
  state: 'open' | 'lost' | 'closed'
  why?: string
}

type Knowledge = Record<PersonaId, KnowledgeState>

function knowledgeAfter(seats: Lesson['seats'], events: KnowledgeStateEvent[]): Knowledge {
  const start = STUDENT_ORDER.map((p) => [p, seats[p] ? 'holds' : 'cleared'])
  return Object.fromEntries([...start, ...events.map((e) => [e.personaId, e.change])]) as Knowledge
}

type Options = { lesson: Lesson; script: SimScript }

/** Shows one lesson as it happens: timer, replies with typing delays, microphone and autopilot. */
export function useClassroom({ lesson, script }: Options) {
  const { mode, minutes } = lesson
  const { toast } = useToast()
  const [connection, setConnection] = useState<ConnectionState>({
    state: REAL_LESSONS ? 'lost' : 'open',
  })
  const [elapsed, setElapsed] = useState(0)
  const [turns, setTurns] = useState<TranscriptTurn[]>([])
  const [notes, setNotes] = useState<DirectorNote[]>([])
  const [events, setEvents] = useState<KnowledgeStateEvent[]>([])
  const [bubbles, setBubbles] = useState<Partial<Record<PersonaId, Bilingual>>>({})
  const [typing, setTyping] = useState<PersonaId | null>(null)
  const [speaking, setSpeaking] = useState<PersonaId | null>(null)
  const [listening, setListening] = useState<ListeningState | null>(null)
  /** The class has heard the teacher and not answered yet. */
  const [thinking, setThinking] = useState(false)
  // ?autopilot=1 (the demo tour link) starts the scripted lesson straight away.
  const [autopilot, setAutopilotState] = useState(() =>
    new URLSearchParams(window.location.search).has('autopilot'),
  )
  const [lastLine, setLastLine] = useState<TeacherLine>()

  const room = useRef<Classroom | null>(null)
  const startedAt = useRef(0)
  const elapsedRef = useRef(0)
  const queueFreeAt = useRef(0)
  const timers = useRef(new Set<number>())
  const spokenIdx = useRef(0)
  const pilot = useRef({ start: 0, next: 0 })
  const mitu = useRef({ spokeAt: 0, notedAt: 0 })

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      fn()
    }, ms)
    timers.current.add(id)
  }, [])

  const note = useCallback((text: string) => {
    setNotes((n) => [...n, { t: elapsedRef.current, text }])
  }, [])

  /** Students answer one after another, each after thinking for a moment. */
  const showReply = useCallback(
    (reply: StudentReply) => {
      const speaker = reply.turn.speaker as PersonaId
      const now = Date.now()
      const at = Math.max(now, queueFreeAt.current)
      const shownAt = at + reply.typingMs
      later(() => setTyping(speaker), at - now)
      later(() => {
        setTyping(null)
        setSpeaking(speaker)
        setBubbles((b) => ({ ...b, [speaker]: reply.turn }))
        setTurns((ts) => [...ts, reply.turn])
        if (speaker === 'mitu') mitu.current = { ...mitu.current, spokeAt: elapsedRef.current }
        if (reply.note) note(reply.note)
        const { event } = reply
        if (event) setEvents((e) => [...e, event])
      }, shownAt - now)
      later(() => setSpeaking((s) => (s === speaker ? null : s)), shownAt + 2200 - now)
      queueFreeAt.current = shownAt + 700
    },
    [later, note],
  )

  useEffect(() => {
    const pending = timers.current
    const forget = () => {
      pending.forEach(window.clearTimeout)
      pending.clear()
      queueFreeAt.current = 0
    }
    const opened = openClassroom(lesson, {
      onReady: (now) => {
        forget()
        startedAt.current = Date.now() - now.elapsed * 1000
        setTurns(now.turns)
        setEvents(now.events)
        setTyping(null)
        setListening(null)
        setThinking(false)
      },
      onHeard: (heard) => setListening({ heard }),
      onTeacherTurn: (turn, move, answered) => {
        setListening(null)
        setThinking(!answered)
        setLastLine({ bn: turn.bn, en: turn.en, move })
        setTurns((ts) =>
          ts.some((x) => x.id === turn.id)
            ? ts.map((x) => (x.id === turn.id ? turn : x))
            : [...ts, turn],
        )
      },
      onReply: showReply,
      onNote: note,
      onTrouble: (message) => {
        setListening(null)
        toast({ tone: 'error', title: message })
      },
      onConnection: (state, why) => {
        setConnection({ state, why })
        if (state === 'open') return
        setListening(null)
        setThinking(false)
      },
    })
    room.current = opened
    return () => {
      opened.leave()
      forget()
    }
  }, [lesson, note, showReply, toast])

  const send = useCallback((line: TeacherLine) => room.current?.say(line), [])

  /** Fake live transcription: types the line out, then sends it. */
  const speak = useCallback(
    (line: TeacherLine) => {
      const chars = Array.from(line.bn)
      chars.forEach((_, i) =>
        later(() => setListening({ line, heard: chars.slice(0, i + 1).join('') }), 300 + i * 45),
      )
      setListening({ line, heard: '' })
      later(
        () => {
          setListening((l) => (l?.line === line ? null : l))
          send(line)
        },
        300 + chars.length * 45 + 700,
      )
    },
    [later, send],
  )

  const toggleMic = useCallback(() => {
    if (!REAL_LESSONS) {
      if (!listening) speak(script.spoken[spokenIdx.current++ % script.spoken.length])
    } else if (listening) {
      room.current?.stopListening()
    } else {
      setListening({ heard: '' })
      room.current?.startListening()
    }
  }, [listening, script.spoken, speak])

  const setAutopilot = useCallback(
    (on: boolean) => {
      pilot.current = { start: elapsedRef.current, next: 0 }
      setAutopilotState(on)
      note(on ? 'Demo autopilot started' : 'Demo autopilot stopped')
    },
    [note],
  )

  // One clock drives the timer, Mitu's silence check and the autopilot.
  const tickRef = useRef<() => void>(() => {})
  useEffect(() => {
    tickRef.current = () => {
      if (connection.state !== 'open') return
      const t = Math.floor((Date.now() - startedAt.current) / 1000)
      elapsedRef.current = t
      setElapsed(t)
      const silence = silenceNote(mitu.current.spokeAt, mitu.current.notedAt, t)
      if (silence) {
        mitu.current = { ...mitu.current, notedAt: t }
        note(silence)
      }
      if (t === (minutes - 1) * 60) note('One minute left of the time you planned')
      if (!autopilot) return
      const { start, next } = pilot.current
      const step = script.autopilot[next]
      if (!step && !listening && Date.now() > queueFreeAt.current) {
        setAutopilotState(false)
        note('Demo autopilot finished')
      } else if (step && t - start >= step.at) {
        pilot.current = { start, next: next + 1 }
        if (mode === 'voice') speak(step)
        else send(step)
      }
    }
  })
  useEffect(() => {
    const id = window.setInterval(() => tickRef.current(), 1000)
    return () => window.clearInterval(id)
  }, [])

  const getRun = (): LiveRun => ({
    durationSec: elapsed,
    mode,
    transcript: turns,
    knowledgeEvents: events,
  })

  return {
    connection,
    elapsed,
    turns,
    notes,
    knowledge: knowledgeAfter(lesson.seats, events),
    bubbles,
    typing,
    speaking,
    listening,
    thinking,
    autopilot,
    lastLine,
    send,
    toggleMic,
    setAutopilot,
    getRun,
  }
}
