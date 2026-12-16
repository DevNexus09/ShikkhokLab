/** Printing, uploading and reading answer sheets on the real API. Same exports as checkMock.ts. */
import type {
  CheckResults,
  DiagnosticTest,
  LowConfidenceRead,
  Misconception,
  Photo,
  PrintedSheet,
  Topic,
} from '@/types'
import { API_BASE, putFile, request, watchEvents } from './http'
import { PROCESSING_STAGES, type ProcessingProgress } from './simulated'

/** The offline demo offers 40 made-up photos instead of real ones. */
export const SAMPLE_PHOTOS: boolean = false

const at = (testId: string) => `/tests/${encodeURIComponent(testId)}`

/** A test to print for one class. An unfinished one for the same topic is used again. */
export const createTest = (sectionId: string, topic: Topic): Promise<DiagnosticTest> =>
  request('/tests', { method: 'POST', body: { sectionId, topic } })
export const getPrintedSheets = (testId: string): Promise<PrintedSheet[]> =>
  request(`${at(testId)}/sheets`)

export const getPhotos = (testId: string): Promise<Photo[]> => request(`${at(testId)}/photos`)

interface UploadTarget {
  id: string
  url: string
  expires: number
}
const TARGET_LIFE_MS = 14 * 60_000 // the server accepts an address for 15 minutes
const targets = new WeakMap<Blob, UploadTarget>()

async function targetFor(testId: string, photo: Blob): Promise<UploadTarget> {
  const known = targets.get(photo)
  if (known && known.expires > Date.now()) return known
  const [made] = await request<{ id: string; url: string }[]>(`${at(testId)}/photos`, {
    method: 'POST',
    body: { photos: [{ contentType: photo.type, size: photo.size }] },
  })
  const target = { ...made, expires: Date.now() + TARGET_LIFE_MS }
  targets.set(photo, target)
  return target
}

/** Sends one photo straight to storage and returns its id. Trying again reuses the same address. */
export async function uploadPhoto(testId: string, photo: Blob): Promise<string> {
  const target = await targetFor(testId, photo)
  await putFile(target.url, photo)
  return target.id
}
export async function removePhoto(testId: string, photoId: string): Promise<void> {
  await request(`${at(testId)}/photos/${encodeURIComponent(photoId)}`, { method: 'DELETE' })
}
/** Says whose sheet a photo shows, when its code could not be read. */
export async function assignPhoto(
  testId: string,
  photoId: string,
  studentId: string,
): Promise<void> {
  await request(`${at(testId)}/photos/${encodeURIComponent(photoId)}`, {
    method: 'PATCH',
    body: { studentId },
  })
}

interface Progress {
  kind: 'progress' | 'completed' | 'failed'
  stage: number
  percent: number
  processed: number
  total: number
}

/** Reads every waiting photo. Rejects when none could be used. Joins a run already going. */
export async function readSheets(
  testId: string,
  _total: number,
  onProgress: (progress: ProcessingProgress) => void,
): Promise<void> {
  await request(`${at(testId)}/process`, { method: 'POST' })
  await new Promise<void>((resolve, reject) => {
    const stop = watchEvents<Progress>(`${at(testId)}/events`, (p) => {
      onProgress({ ...p, stage: PROCESSING_STAGES[p.stage] })
      if (p.kind === 'progress') return
      stop()
      if (p.kind === 'completed') resolve()
      else reject(new Error('None of the photos could be read. See why below each one.'))
    })
  })
}

/** Settles what a student wrote. Returns the results with the matches worked out again. */
export const confirmAnswer = (
  testId: string,
  studentId: string,
  questionNumber: number,
  answer: string,
): Promise<CheckResults> =>
  request(`${at(testId)}/answers/${encodeURIComponent(studentId)}/${questionNumber}`, {
    method: 'PATCH',
    body: { answer },
  })
/** Where the photo of an unclear answer is, if it is still kept. */
export const cropUrl = (testId: string, read: LowConfidenceRead): string | undefined =>
  read.hasPhoto
    ? `${API_BASE}${at(testId)}/crops/${encodeURIComponent(read.studentId)}/${read.questionNumber}`
    : undefined
export const nameCluster = (
  clusterId: string,
  title: string,
  description: string,
): Promise<Misconception> =>
  request('/bank/drafts', { method: 'POST', body: { clusterId, title, description } })

/** Uploads the scanned consent form. Its key goes to recordConsent. */
export async function uploadConsentForm(file: File): Promise<string> {
  const target = await request<{ url: string; documentKey: string }>('/school/consent/document', {
    method: 'POST',
    body: { contentType: file.type, size: file.size },
  })
  await putFile(target.url, file)
  return target.documentKey
}
