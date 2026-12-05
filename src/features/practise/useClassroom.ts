import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  Bilingual,
  KnowledgeState,
  KnowledgeStateEvent,
  LiveRun,
  Persona,
  PersonaId,
  SimScript,
  TeacherLine,
  ClassMove,
  TranscriptTurn,
} from '@/types'
import { createSim, respond, silenceCheck, STUDENT_ORDER, type SimConfig } from './simulation'

export interface DirectorNote {
  t: number
  text: string
}

export interface ListeningState {
  heard: string
  line: TeacherLine
}

const CAUSE: Record<ClassMove, string> = {
  'ask-mitu': 'Asked Mitu by name',
  model: 'Concrete model',
  counter: 'Counter-example',
  explain: 'Asked to explain',
  check: 'Whole-class check',
}

type Options = {
  personas: Persona[]
  script: SimScript
  seats?: Partial<Record<PersonaId, string>>
  mode: 'voice' | 'text'
}

/** Runs the scripted lesson: timer, reply queue with typing delays, fake mic and autopilot. */
export function useClassroom({ personas, script, seats, mode }: Options) {
  const [sim, setSim] = useState(() => createSim(seats))
  const simRef = useRef(sim)
  const [elapsed, setElapsed] = useState(0)
  const [turns, setTurns] = useState<TranscriptTurn[]>([])
  const [notes, setNotes] = useState<DirectorNote[]>([])
  const [events, setEvents] = useState<KnowledgeStateEvent[]>([])
  const [knowledge, setKnowledge] = useState(() =>
    Object.fromEntries(STUDENT_ORDER.map((p) => [p, sim.students[p].knowledge])),
  )
  const [bubbles, setBubbles] = useState<Partial<Record<PersonaId, Bilingual>>>({})
  const [typing, setTyping] = useState<PersonaId | null>(null)
  const [speaking, setSpeaking] = useState<PersonaId | null>(null)
  const [listening, setListening] = useState<ListeningState | null>(null)
  // ?autopilot=1 (the demo tour link) starts the scripted lesson straight away.
  const [autopilot, setAutopilotState] = useState(() =>
    new URLSearchParams(window.location.search).has('autopilot'),
  )
  const [lastLine, setLastLine] = useState<TeacherLine>()

  const startedAt = useRef(0)
  const elapsedRef = useRef(0)
  const queueFreeAt = useRef(0)
  const timers = useRef(new Set<number>())
  const spokenIdx = useRef(0)
  const pilot = useRef({ start: 0, next: 0 })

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

  const send = useCallback(
    (line: TeacherLine) => {
      const t = elapsedRef.current
      const config: SimConfig = {
        script,
        names: Object.fromEntries(personas.map((p) => [p.id, p.name])) as SimConfig['names'],
      }
      const text = line.bn === line.en ? line.bn : `${line.bn} ${line.en}`
      const res = respond(simRef.current, { text, move: line.move, t }, config)
      simRef.current = res.state
      setSim(res.state)
      setLastLine(line)
      setTurns((ts) => [
        ...ts,
        { id: `live-${ts.length}`, t, speaker: 'teacher', bn: line.bn, en: line.en },
      ])
      res.notes.forEach(note)

      const cause = line.move ? CAUSE[line.move] : 'Teacher prompt'
      let at = Math.max(Date.now(), queueFreeAt.current)
      for (const r of res.replies) {
        const shownAt = at + r.typingMs
        later(() => setTyping(r.speaker), at - Date.now())
        later(() => {
          const now = elapsedRef.current
          setTyping(null)
          setSpeaking(r.speaker)
          setBubbles((b) => ({ ...b, [r.speaker]: r.line }))
          setTurns((ts) => [
            ...ts,
            { id: `live-${ts.length}`, t: now, speaker: r.speaker, ...r.line },
          ])
          if (r.note) note(r.note)
          if (r.change) {
            const misconceptionId = simRef.current.students[r.speaker].misconceptionId ?? ''
            const change = r.change
            setEvents((e) => [
              ...e,
              { t: now, personaId: r.speaker, misconceptionId, change, cause },
            ])
            setKnowledge((k) => ({ ...k, [r.speaker]: change as KnowledgeState }))
          }
        }, shownAt - Date.now())
        later(() => setSpeaking((s) => (s === r.speaker ? null : s)), shownAt + 2200 - Date.now())
        at = shownAt + 700
      }
      queueFreeAt.current = at
    },
    [later, note, personas, script],
  )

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
    if (listening) return
    speak(script.spoken[spokenIdx.current++ % script.spoken.length])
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
      const t = Math.floor((Date.now() - startedAt.current) / 1000)
      elapsedRef.current = t
      setElapsed(t)
      const silence = silenceCheck(simRef.current, t)
      simRef.current = silence.state
      if (silence.note) note(silence.note)
      if (!autopilot) return
      const { start, next } = pilot.current
      const step = script.autopilot[next]
      if (!step && !listening && Date.now() > queueFreeAt.current) {
        setAutopilotState(false)
        note('Demo autopilot finished')
      } else if (step && t - start >= step.at) {
        pilot.current.next += 1
        if (mode === 'voice') speak(step)
        else send(step)
      }
    }
  })

  useEffect(() => {
    startedAt.current = Date.now()
    const id = window.setInterval(() => tickRef.current(), 1000)
    const pending = timers.current
    return () => {
      window.clearInterval(id)
      pending.forEach(window.clearTimeout)
    }
  }, [])

  const getRun = (): LiveRun => ({
    durationSec: elapsed,
    mode,
    transcript: turns,
    knowledgeEvents: events,
  })

  return {
    sim,
    elapsed,
    turns,
    notes,
    knowledge: knowledge as Record<PersonaId, KnowledgeState>,
    bubbles,
    typing,
    speaking,
    listening,
    autopilot,
    lastLine,
    send,
    speak,
    toggleMic,
    setAutopilot,
    getRun,
  }
}
