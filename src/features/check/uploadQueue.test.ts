import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { forgetAllPhotos, savedPhotos } from '@/lib/photoStore'
import { sentEarlier, UploadQueue } from './uploadQueue'

const offline = new Error('offline')
const photo = (name: string) => new File([name], name, { type: 'image/jpeg' })

function queue(send: (blob: Blob) => Promise<string>): UploadQueue {
  return new UploadQueue('t-1', {
    prepare: (file) =>
      (file as File).name === 'broken.heic'
        ? Promise.reject(new Error('This photo could not be opened.'))
        : Promise.resolve(file),
    send,
    isTemporary: (e) => e === offline,
  })
}
const statuses = (q: UploadQueue) => q.snapshot().map((p) => p.status)

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => forgetAllPhotos())

it('sends photos, at most three at once, and forgets them once sent', async () => {
  let going = 0
  let most = 0
  const q = queue(async () => {
    most = Math.max(most, ++going)
    await new Promise((r) => setTimeout(r, 5))
    going--
    return 'as-1'
  })

  await q.add(['a', 'b', 'c', 'd', 'e'].map(photo))

  await vi.waitFor(() => expect(statuses(q)).toEqual(Array(5).fill('sent')))
  expect(most).toBeLessThanOrEqual(3)
  expect(await savedPhotos('t-1')).toEqual([])
})

it('keeps a photo while offline and sends it when the connection is back', async () => {
  const send = vi.fn().mockRejectedValueOnce(offline).mockResolvedValue('as-1')
  const q = queue(send)

  await q.add([photo('a')])
  await vi.waitFor(() => expect(statuses(q)).toEqual(['waiting']))
  expect(await savedPhotos('t-1')).toHaveLength(1)
  q.retryNow()

  await vi.waitFor(() => expect(statuses(q)).toEqual(['sent']))
  q.close()
})

it('resumes unsent photos after a reload', async () => {
  const before = queue(() => Promise.reject(offline))
  await before.add([photo('a'), photo('b')])
  await vi.waitFor(() => expect(statuses(before)).toEqual(['waiting', 'waiting']))
  before.close()

  const after = queue(() => Promise.resolve('as-1'))
  await after.resume()

  await vi.waitFor(() => expect(statuses(after)).toEqual(['sent', 'sent']))
})

it('holds a photo once when it is picked while earlier ones are still loading', async () => {
  const before = queue(() => Promise.reject(offline))
  await before.add([photo('old')])
  before.close()

  const q = queue(() => Promise.reject(offline))
  // React mounts twice in development, so `resume` may also run twice at once.
  await Promise.all([q.resume(), q.add([photo('a'), photo('b')]), q.resume()])

  expect(
    q
      .snapshot()
      .map((p) => p.name)
      .sort(),
  ).toEqual(['a', 'b', 'old'])
  q.close()
})

it('stops and says why when the server refuses a photo or it cannot be opened', async () => {
  const q = queue(() => Promise.reject(new Error('Each photo can be at most 8 MB.')))

  await q.add([photo('a'), photo('broken.heic')])

  await vi.waitFor(() => expect(statuses(q)).toEqual(['failed', 'failed']))
  expect(q.snapshot().map((p) => p.error)).toEqual([
    'Each photo can be at most 8 MB.',
    'This photo could not be opened.',
  ])
})

it('removes a photo from the list and from the browser', async () => {
  const q = queue(() => Promise.reject(offline))
  await q.add([photo('a')])

  await q.remove(q.snapshot()[0].id)

  expect(q.snapshot()).toEqual([])
  expect(await savedPhotos('t-1')).toEqual([])
  q.close()
})

it('counts a photo once when the list of earlier photos already has it', () => {
  const onServer = [
    { id: 'as-old', status: 'waiting' as const },
    { id: 'as-new', status: 'waiting' as const },
    { id: 'as-read', status: 'read' as const },
  ]
  const now = [{ id: 'x', name: '1.jpg', status: 'sent' as const, photoId: 'as-new' }]

  expect(sentEarlier(onServer, now)).toBe(1)
  expect(sentEarlier(onServer, [])).toBe(2)
})
