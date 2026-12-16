/** The offline demo has no platform staff, so nobody reaches these, and it reports nothing. */
import type {
  AdminSchool,
  AdminSchoolPatch,
  AdminUser,
  FeedbackReport,
  FeedbackStatus,
  JobsOverview,
  PilotSchool,
  SpendRow,
} from '@/types'

const none = () => Promise.reject(new Error('The admin console is not part of the demo.'))

export const unlockAdmin: (code: string) => Promise<{ ok: boolean }> = none
export const needsStaffCode: (error: unknown) => boolean = () => false
export const getAdminSchools: () => Promise<AdminSchool[]> = none
export const getAdminUsers: (schoolId: string) => Promise<AdminUser[]> = none
export const updateAdminSchool: (
  schoolId: string,
  changes: AdminSchoolPatch,
) => Promise<AdminSchool> = none
export const getPilot: () => Promise<PilotSchool[]> = none
export const getFeedback: () => Promise<FeedbackReport[]> = none
export const setFeedbackStatus: (
  reportId: string,
  status: FeedbackStatus,
) => Promise<FeedbackReport> = none
export const screenshotUrl: (reportId: string) => string = () => ''
export const sendFeedback: (note: string, screenshot?: Blob) => Promise<boolean> = () =>
  new Promise((resolve) => setTimeout(() => resolve(true), 400))
export const getAdminJobs: () => Promise<JobsOverview> = none
export const retryJob: (jobId: number) => Promise<JobsOverview> = none
export const getAdminSpend: () => Promise<SpendRow[]> = none
export const reportError: (message: string, stack?: string) => void = () => undefined
