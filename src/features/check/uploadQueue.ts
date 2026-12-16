import { forgetPhoto, savePhoto, savedPhotos } from '@/lib/photoStore'
import type { Photo } from '@/types'

export interface QueuedPhoto {
  id: string
  name: string
  /** waiting = will be sent (again) by itself; failed = needs the teacher. */
  status: 'waiting' | 'sending' | 'sent' | 'failed'
  previewUrl?: string
  /** Its id on the server, once sent. */
  photoId?: string
  error?: string
}

/**
 * How many photos on the server came from an earlier visit. That list can load after a photo of this
 * visit was sent, and then has it too: it must not count twice.
 */
export function sentEarlier(onServer: readonly Photo[], now: readonly QueuedPhoto[]): number {
  const mine = new Set(now.map((p) => p.photoId))
  return onServer.filter((p) => p.status === 'waiting' && !mine.has(p.id)).length
}

interface Tools {
  prepare: (file: Blob) => Promise<Blob>
  send: (photo: Blob) => Promise<string>
  /** True for a lost connection or a server hiccup: worth trying again without asking. */
  isTemporary: (error: unknown) => boolean
}

const AT_ONCE = 3
const RETRY_MS = 5000

/**
 * Sends photos a few at a time. Each is saved in the browser first, so they survive going offline
 * and reloading the page; `resume` picks them up again.
 */
export class UploadQueue {
  private readonly testId: string
  private readonly tools: Tools
  private photos: readonly QueuedPhoto[] = []
  private readonly blobs = new Map<string, Blob>()
  private readonly listeners = new Set<() => void>()
  private retry: ReturnType<typeof setTimeout> | undefined
  private closed = false

  constructor(testId: string, tools: Tools) {
    this.testId = testId
    this.tools = tools
  }

  readonly snapshot = (): readonly QueuedPhoto[] => this.photos

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Loads photos left over from an earlier visit and starts sending. */
  readonly resume = async (): Promise<void> => {
    this.closed = false // React may mount, unmount and mount again with the same queue
    // Without browser storage, uploads still work; they just do not survive a reload.
    for (const saved of await savedPhotos(this.testId).catch(() => [])) {
      if (this.closed) return
      this.hold(saved.id, saved.name, saved.blob)
    }
    this.pump()
  }

  async add(files: Iterable<File>): Promise<void> {
    for (const file of files) {
      const id = crypto.randomUUID()
      try {
        const blob = await this.tools.prepare(file)
        await savePhoto({ id, testId: this.testId, name: file.name, blob }).catch(() => undefined)
        this.hold(id, file.name, blob)
        this.pump()
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e)
        this.set([...this.photos, { id, name: file.name, status: 'failed', error }])
      }
    }
  }

  async remove(id: string): Promise<void> {
    const photo = this.photos.find((p) => p.id === id)
    if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl)
    this.blobs.delete(id)
    this.set(this.photos.filter((p) => p.id !== id))
    await forgetPhoto(id).catch(() => undefined)
  }

  /** Sends everything that is waiting or failed. Also called when the connection comes back. */
  readonly retryNow = (): void => {
    clearTimeout(this.retry)
    this.set(
      this.photos.map((p) =>
        p.status === 'failed' && this.blobs.has(p.id)
          ? { ...p, status: 'waiting', error: undefined }
          : p,
      ),
    )
    this.pump()
  }

  close(): void {
    this.closed = true
    clearTimeout(this.retry)
    for (const p of this.photos) if (p.previewUrl) URL.revokeObjectURL(p.previewUrl)
  }

  private hold(id: string, name: string, blob: Blob): void {
    // `add` and `resume` can both come across a photo that has just been saved.
    if (this.photos.some((p) => p.id === id)) return
    this.blobs.set(id, blob)
    const previewUrl = URL.createObjectURL(blob)
    this.set([...this.photos, { id, name, previewUrl, status: 'waiting' }])
  }

  private set(photos: readonly QueuedPhoto[]): void {
    this.photos = photos
    this.listeners.forEach((listener) => listener())
  }

  private change(id: string, changes: Partial<QueuedPhoto>): void {
    this.set(this.photos.map((p) => (p.id === id ? { ...p, ...changes } : p)))
  }

  private pump(): void {
    if (this.closed) return
    const sending = this.photos.filter((p) => p.status === 'sending').length
    const next = this.photos.filter((p) => p.status === 'waiting').slice(0, AT_ONCE - sending)
    for (const photo of next) {
      this.change(photo.id, { status: 'sending' })
      void this.send(photo.id)
    }
  }

  private async send(id: string): Promise<void> {
    const blob = this.blobs.get(id)
    if (!blob) return
    try {
      const photoId = await this.tools.send(blob)
      await forgetPhoto(id).catch(() => undefined)
      this.blobs.delete(id)
      this.change(id, { status: 'sent', photoId })
      this.pump()
    } catch (e) {
      if (this.tools.isTemporary(e)) {
        this.change(id, { status: 'waiting' })
        clearTimeout(this.retry)
        this.retry = setTimeout(() => this.pump(), RETRY_MS)
      } else {
        this.change(id, { status: 'failed', error: e instanceof Error ? e.message : String(e) })
        this.pump()
      }
    }
  }
}
