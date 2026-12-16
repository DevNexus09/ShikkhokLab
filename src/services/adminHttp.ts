/** The platform admin console, and reports of broken pages. Same exports as adminMock.ts. */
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
import { API_BASE, ApiError, putFile, request } from './http'

const id = encodeURIComponent

/** The admin console opens for 12 hours with a code from the person's authenticator app. */
export const unlockAdmin = (code: string): Promise<{ ok: boolean }> =>
  request('/admin/unlock', { method: 'POST', body: { code } })
export const needsStaffCode = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'staff_code_required'
export const getAdminSchools = (): Promise<AdminSchool[]> => request('/admin/schools')
export const getAdminUsers = (schoolId: string): Promise<AdminUser[]> =>
  request(`/admin/schools/${id(schoolId)}/users`)
export const updateAdminSchool = (
  schoolId: string,
  changes: AdminSchoolPatch,
): Promise<AdminSchool> =>
  request(`/admin/schools/${id(schoolId)}`, { method: 'PATCH', body: changes })
export const getPilot = (): Promise<PilotSchool[]> => request('/admin/pilot')
export const getFeedback = (): Promise<FeedbackReport[]> => request('/admin/feedback')
export const setFeedbackStatus = (
  reportId: string,
  status: FeedbackStatus,
): Promise<FeedbackReport> =>
  request(`/admin/feedback/${id(reportId)}`, { method: 'PATCH', body: { status } })
export const screenshotUrl = (reportId: string): string =>
  `${API_BASE}/admin/feedback/${id(reportId)}/screenshot`
export const getAdminJobs = (): Promise<JobsOverview> => request('/admin/jobs')
export const retryJob = (jobId: number): Promise<JobsOverview> =>
  request(`/admin/jobs/${jobId}/retry`, { method: 'POST' })
export const getAdminSpend = (): Promise<SpendRow[]> => request('/admin/spend')

/** Saves the note, then the picture. False: the note arrived but the picture did not. */
export async function sendFeedback(note: string, screenshot?: Blob): Promise<boolean> {
  const sent = await request<{ uploadUrl?: string }>('/feedback', {
    method: 'POST',
    body: {
      note,
      page: window.location.pathname.slice(0, 200),
      version: __APP_VERSION__,
      screenshotSize: screenshot?.size,
    },
  })
  if (!screenshot || !sent.uploadUrl) return true
  try {
    await putFile(sent.uploadUrl, screenshot)
    return true
  } catch {
    return false
  }
}

/** Never throws, and not through request(): a report about a broken page must not break it more. */
export function reportError(message: string, stack = ''): void {
  void fetch(`${API_BASE}/client-errors`, {
    method: 'POST',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: message.slice(0, 500),
      stack: stack.slice(0, 4000),
      path: window.location.pathname.slice(0, 200), // no query: it can hold a password reset token
      version: __APP_VERSION__,
    }),
  }).catch(() => undefined)
}
