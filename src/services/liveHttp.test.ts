import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ClassroomEvents, Lesson } from '@/types'
import { record } from '@/lib/microphone'
import { openClassroom, waitForMarks } from './liveHttp'

vi.mock('@/lib/microphone', () => ({ record: vi.fn() }))

/** Stands in for the browser's WebSocket; the test plays the server. */
class FakeSocket {
  static OPEN = 1
  static all: FakeSocket[] = []
  readyState = 1
  sent: { type: string; key?: string }[] = []
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number; reason: string }) => void
  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data) as { type: string })
  }
  close() {
    this.readyState = 3
  }
  receive(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) })
  }
  drop(code = 1006, reason = '') {
    this.readyState = 3
    this.onclose?.({ code, reason })
  }
}

const lesson: Lesson = {
  id: 'ps-1',
  topic: 'fractions',
  seats: {},
  mode: 'text',
  minutes: 10,
  coachStatus: 'live',
}
const ready = (lastKey = '') => ({ type: 'ready', elapsed: 3, lastKey, turns: [], events: [] })
const says = (bn: string) => ({ bn, en: bn })

function events() {
  return {
    onReady: vi.fn<ClassroomEvents['onReady']>(),
    onHeard: vi.fn<ClassroomEvents['onHeard']>(),
    onTeacherTurn: vi.fn<ClassroomEvents['onTeacherTurn']>(),
    onReply: vi.fn<ClassroomEvents['onReply']>(),
    onNote: vi.fn<ClassroomEvents['onNote']>(),
    onTrouble: vi.fn<ClassroomEvents['onTrouble']>(),
    onConnection: vi.fn<ClassroomEvents['onConnection']>(),
  }
}

function reply(status: number, body: object) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }))
}

/** Lets promises settle and timers run for this long. */
const pass = (ms = 0) => vi.advanceTimersByTimeAsync(ms)

beforeEach(() => {
  vi.useFakeTimers()
  FakeSocket.all = []
  vi.stubGlobal('WebSocket', FakeSocket)
  vi.stubGlobal(
    'fetch',
    vi.fn(() => reply(200, { data: { url: '/api/v1/live?signature=x' } })),
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('openClassroom over the network', () => {
  it('opens the signed address as a WebSocket and reports where the lesson stands', async () => {
    const on = events()
    openClassroom(lesson, on)
    await pass()
    FakeSocket.all[0].receive(ready())

    expect(FakeSocket.all[0].url).toMatch(/^ws:\/\/.+\/api\/v1\/live\?signature=x$/)
    expect(on.onConnection).toHaveBeenLastCalledWith('open')
    expect(on.onReady.mock.calls[0][0].elapsed).toBe(3)
  })

  it('comes back after a drop and sends again only what the server has not saved', async () => {
    const on = events()
    const room = openClassroom(lesson, on)
    await pass()
    const [first] = FakeSocket.all
    first.receive(ready())
    for (const line of ['one', 'two', 'three']) room.say(says(line))
    const [one, two, three] = first.sent.map((m) => m.key)
    first.receive({ type: 'teacher_turn', turn: {}, key: one, saved: true })

    first.drop()
    room.say(says('four')) // said while offline
    expect(on.onConnection).toHaveBeenLastCalledWith('lost')
    await pass(500)
    const second = FakeSocket.all[1]
    second.receive(ready(two)) // "two" was saved, but the answer got lost

    expect(second.sent.map((m) => m.key)).toEqual([three, expect.any(String)])
    expect(second.sent[1]).toMatchObject({ type: 'teacher_text', bn: 'four' })
  })

  it('finishes the spoken sentence before a line sent in the middle of it', async () => {
    vi.mocked(record).mockResolvedValue(vi.fn())
    const room = openClassroom(lesson, events())
    await pass()
    const [socket] = FakeSocket.all
    socket.receive(ready())
    room.startListening()
    await pass()
    room.say(says('look'))

    expect(socket.sent.map((m) => m.type)).toEqual(['audio_start', 'audio_end', 'teacher_text'])
  })

  it('stops with the reason when the server closes the lesson on purpose', async () => {
    const on = events()
    openClassroom(lesson, on)
    await pass()
    FakeSocket.all[0].drop(4409, 'This lesson was opened in another window.')
    await pass(60_000)

    expect(on.onConnection).toHaveBeenLastCalledWith(
      'closed',
      'This lesson was opened in another window.',
    )
    expect(FakeSocket.all).toHaveLength(1)
  })

  it('gives up after two minutes without a connection', async () => {
    const on = events()
    openClassroom(lesson, on)
    await pass()
    vi.mocked(fetch).mockRejectedValue(new TypeError('offline'))
    FakeSocket.all[0].drop()
    await pass(140_000)
    const tries = vi.mocked(fetch).mock.calls.length
    await pass(60_000)

    expect(on.onConnection.mock.lastCall?.[0]).toBe('closed')
    expect(vi.mocked(fetch).mock.calls).toHaveLength(tries)
  })

  it('does not reconnect once the teacher has left', async () => {
    const room = openClassroom(lesson, events())
    await pass()
    room.leave()
    FakeSocket.all[0].drop()
    await pass(60_000)

    expect(FakeSocket.all).toHaveLength(1)
  })
})

describe('waitForMarks', () => {
  it('says it is waiting, then returns when the coach is done', async () => {
    const statuses = ['pending', 'pending', 'ready']
    vi.mocked(fetch).mockImplementation(() =>
      reply(200, { data: { coachStatus: statuses.shift() } }),
    )
    const onPending = vi.fn()
    const result = waitForMarks('ps-1', onPending)
    await pass(4000)

    expect(await result).toBe('ready')
    expect(onPending).toHaveBeenCalledTimes(2)
  })

  it('stops asking after a minute', async () => {
    vi.mocked(fetch).mockImplementation(() => reply(200, { data: { coachStatus: 'pending' } }))
    const result = waitForMarks('ps-1', vi.fn())
    await pass(61_000)

    expect(await result).toBe('pending')
  })
})
