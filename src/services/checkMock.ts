/** Printing, uploading and reading answer sheets in the offline demo. No photo leaves the device. */
import { sections } from '@/data/classes'
import { diagnostics } from '@/data/diagnostics'
import { misconceptionBank } from '@/data/misconceptionBank'
import type {
  DiagnosticTest,
  LowConfidenceRead,
  Misconception,
  Photo,
  PrintedSheet,
  Topic,
} from '@/types'
import { runSheetProgress, type ProcessingProgress } from './simulated'

export const SAMPLE_PHOTOS: boolean = true

const DELAY_MS = 300
const wait = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), DELAY_MS))

const testFor = (topic: Topic) => diagnostics.find((d) => d.topic === topic) ?? diagnostics[0]

/** The demo's finished test for the topic, shown for the chosen class. */
export const createTest = (sectionId: string, topic: Topic): Promise<DiagnosticTest> =>
  wait({ ...testFor(topic), sectionId })
export const getPrintedSheets: (testId: string) => Promise<PrintedSheet[]> = () =>
  wait(sections[0].students.map(({ roll, name }) => ({ roll, name, qr: [] })))

export const getPhotos: (testId: string) => Promise<Photo[]> = () => wait([])
export const uploadPhoto: (testId: string, photo: Blob) => Promise<string> = () => wait('demo')
export const removePhoto: (testId: string, photoId: string) => Promise<void> = () => wait(undefined)
export const assignPhoto: (
  testId: string,
  photoId: string,
  studentId: string,
) => Promise<void> = () => wait(undefined)
export const readSheets = (
  _testId: string,
  total: number,
  onProgress: (progress: ProcessingProgress) => void,
): Promise<void> => runSheetProgress(total, onProgress)

export const cropUrl: (testId: string, read: LowConfidenceRead) => string | undefined = () =>
  undefined
export const nameCluster = (
  clusterId: string,
  title: string,
  description: string,
): Promise<Misconception> =>
  wait({ ...misconceptionBank[0], id: clusterId, title: { en: title, bn: title }, description })
export const uploadConsentForm: (file: File) => Promise<string> = () => wait('demo')
