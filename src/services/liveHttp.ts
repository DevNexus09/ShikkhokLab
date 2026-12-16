/** The live classroom with the real AI class. Same exports as liveMock.ts. */
import { record } from '@/lib/microphone'
import { createVoicePlayer } from '@/lib/voicePlayer'
import type {
  ClassMove,
  Classroom,
  ClassroomEvents,
  CoachStatus,
  KnowledgeStateEvent,
  Lesson,
  LiveRun,
  NewLesson,
  StudentReply,
  TeacherLine,
  TranscriptTurn,
} from '@/types'
import { ApiError, request } from './http'

export const REAL_LESSONS: boolean = true

const at = (lessonId: string) => `/practise/sessions/${encodeURIComponent(lessonId)}`

export const startLesson = (lesson: NewLesson): Promise<Lesson> =>
  request('/practise/sessions', { method: 'POST', body: lesson })

/** 'new' is the demo tour's address: it starts a lesson with the usual five students. */
export const getLesson = (lessonId: string): Promise<Lesson> =>
  lessonId === 'new'
    ? startLesson({
        topic: 'fractions',
        seats: {},
        mode: 'text',
        difficulty: 'typical',
        minutes: 10,
      })
    : request(`${at(lessonId)}/lesson`)

// The run is for the mock: the server has the transcript.
export const endLesson: (lessonId: string, run?: LiveRun) => Promise<string> = async (lessonId) => {
  await request(`${at(lessonId)}/end`, { method: 'POST' })
  return lessonId
}

const POLL_MS = 2000
const MAX_POLLS = 30
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Waits up to a minute for the coach. Still 'pending' after that means: look again later. */
export async function waitForMarks(sessionId: string, onPending: () => void): Promise<CoachStatus> {
  if (sessionId === 's-new') return 'ready' // the demo tour: shows the newest session
  for (let i = 0; ; i++) {
    const { coachStatus } = await request<Lesson>(`${at(sessionId)}/lesson`)
    if (coachStatus !== 'pending' || i === MAX_POLLS) return coachStatus
    onPending()
    await pause(POLL_MS)
  }
}

// ---------------------------------------------------------------- The live connection

/** Same as in backend/app/schemas/live.py. */
type ServerMessage =
  | {
      type: 'ready'
      elapsed: number
      lastKey: string
      turns: TranscriptTurn[]
      events: KnowledgeStateEvent[]
    }
  | { type: 'partial_transcript'; text: string }
  | { type: 'teacher_turn'; turn: TranscriptTurn; key: string; saved: boolean; move?: ClassMove }
  | ({ type: 'student_turn' } & StudentReply)
  | { type: 'note'; text: string }
  | { type: 'audio'; mp3: string }
  | { type: 'error'; code: string; message: string }

const RECONNECT_FOR_MS = 120_000
const FIRST_RETRY_MS = 500
const MAX_RETRY_MS = 8000
const MAX_SPEECH_MS = 55_000 // the server listens to a minute at most
const OUR_CODES = 4400 // close codes from here on come with a reason to show

const socketAddress = (url: string) =>
  new URL(url, window.location.href).href.replace(/^http/, 'ws')

export function openClassroom(lesson: Lesson, on: ClassroomEvents): Classroom {
  const voices = createVoicePlayer()
  let socket: WebSocket | undefined
  let left = false
  let lostAt = 0
  let retries = 0
  let stopRecording: (() => void) | undefined
  let listening = false
  let sentence = 0
  let count = 0
  // Lines the server has not saved yet. They are sent again after a reconnect.
  let unsaved: { key: string; line: TeacherLine }[] = []

  const isOpen = () => socket?.readyState === WebSocket.OPEN
  const send = (message: object) => isOpen() && socket?.send(JSON.stringify(message))
  const sendLine = ({ key, line }: { key: string; line: TeacherLine }) =>
    send({ type: 'teacher_text', key, ...line })

  function stopMicrophone(): void {
    listening = false
    stopRecording?.()
    stopRecording = undefined
  }

  function close(why: string): void {
    stopMicrophone()
    left = true
    on.onConnection('closed', why)
  }

  function retry(): void {
    if (left) return
    stopMicrophone()
    lostAt ||= Date.now()
    if (Date.now() - lostAt > RECONNECT_FOR_MS) {
      close('The connection was lost. What you taught is saved: end the lesson to get your marks.')
      return
    }
    on.onConnection('lost')
    window.setTimeout(() => void connect(), Math.min(FIRST_RETRY_MS * 2 ** retries++, MAX_RETRY_MS))
  }

  async function connect(): Promise<void> {
    let url: string
    try {
      url = (await request<{ url: string }>(`${at(lesson.id)}/connect`, { method: 'POST' })).url
    } catch (error) {
      const refused = error instanceof ApiError && error.status >= 400 && error.status < 500
      if (left) return
      if (refused) close(error.message)
      else retry()
      return
    }
    if (left) return
    const mine = new WebSocket(socketAddress(url))
    socket = mine
    mine.onmessage = (e: MessageEvent<string>) => receive(JSON.parse(e.data) as ServerMessage)
    mine.onclose = (e) => {
      if (left || socket !== mine) return
      if (e.code >= OUR_CODES) close(e.reason)
      else retry()
    }
  }

  function receive(message: ServerMessage): void {
    switch (message.type) {
      case 'ready': {
        lostAt = retries = 0
        // Everything up to the last line the server saved has arrived.
        unsaved = unsaved.slice(unsaved.findIndex((u) => u.key === message.lastKey) + 1)
        on.onConnection('open')
        on.onReady(message)
        unsaved.forEach(sendLine)
        return
      }
      case 'partial_transcript':
        return on.onHeard(message.text)
      case 'teacher_turn':
        if (message.saved) unsaved = unsaved.filter((u) => u.key !== message.key)
        return on.onTeacherTurn(message.turn, message.move, message.saved)
      case 'student_turn':
        return on.onReply(message)
      case 'note':
        return on.onNote(message.text)
      case 'audio':
        return voices.play(message.mp3)
      case 'error':
        return on.onTrouble(message.message)
    }
  }

  async function listen(): Promise<void> {
    if (listening || !isOpen()) return
    listening = true
    const mine = ++sentence
    voices.stop()
    send({ type: 'audio_start' })
    try {
      const stop = await record((piece) => isOpen() && socket?.send(piece))
      // Tapped off, and perhaps on again, before the microphone was ready.
      if (!listening || mine !== sentence) return stop()
      const timer = window.setTimeout(stopListening, MAX_SPEECH_MS)
      stopRecording = () => {
        window.clearTimeout(timer)
        stop()
      }
    } catch {
      stopListening()
      on.onTrouble('The microphone could not be used. You can type instead.')
    }
  }

  function stopListening(): void {
    if (!listening) return
    stopMicrophone()
    send({ type: 'audio_end' })
  }

  void connect()
  return {
    say: (line) => {
      const said = { key: `${Date.now()}-${count++}`, line }
      unsaved = [...unsaved, said]
      voices.stop()
      stopListening() // a sentence being spoken goes first, or the server would lose this line
      sendLine(said)
    },
    startListening: () => void listen(),
    stopListening,
    leave: () => {
      left = true
      stopMicrophone()
      voices.stop()
      socket?.close()
    },
  }
}
