/** Sign-in, onboarding and settings on the real API. Same exports as accountMock.ts. */
import type {
  Account,
  ClassSection,
  ImportResult,
  MyInvite,
  NewSection,
  OnboardingDraft,
  OtpChallenge,
  Preferences,
  ProfilePatch,
  Role,
  SchoolSettingsPatch,
  SignupValues,
  Team,
} from '@/types'
import { request, requestFile } from './http'

export { onSignedOut } from './http'

/** Password-free demo sign-in. The server only allows it on a developer's machine and in CI. */
export const DEMO_LOGIN: boolean = import.meta.env.DEV
/** The code that always works, shown on the code screen. Only the offline mock has one. */
export const DEMO_CODE: string | undefined = undefined

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body })
const patch = <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body })

/** Null when nobody is signed in. */
export const getAccount = (): Promise<Account | null> => request('/auth/session')
export const demoLogin = (role: Role): Promise<Account> => post('/auth/demo', { role })
export const login = (email: string, password: string): Promise<Account> =>
  post('/auth/login', { email, password })
export const signup = (values: SignupValues): Promise<OtpChallenge> => post('/auth/signup', values)
export const requestLoginCode = (phone: string): Promise<OtpChallenge> =>
  post('/auth/otp/request', { phone })
export const verifyCode = (challengeId: string, code: string): Promise<Account> =>
  post('/auth/otp/verify', { challengeId, code })
export const logoutOthers = (): Promise<{ ok: boolean }> => post('/auth/logout/others')
export async function logout(): Promise<void> {
  await post('/auth/logout')
}
export async function sendEmailCheck(): Promise<void> {
  await post('/auth/email/send')
}
export const verifyEmail = (token: string): Promise<Account> =>
  post('/auth/email/verify', { token })
export async function requestPasswordReset(email: string): Promise<void> {
  await post('/auth/password/forgot', { email })
}
export async function resetPassword(token: string, password: string): Promise<void> {
  await post('/auth/password/reset', { token, password })
}

export const completeOnboarding = (draft: OnboardingDraft): Promise<Account> =>
  post('/onboarding', {
    role: draft.role,
    school: draft.school,
    years: draft.years,
    topics: draft.topics,
    classes: draft.classes.map(({ classLevel, section, students }) => ({
      classLevel,
      section,
      students,
    })),
    consentSignedBy: draft.consentSignedBy.trim() || undefined,
  })
export const updateProfile = (changes: ProfilePatch): Promise<Account> => patch('/me', changes)
export const updatePreferences = (changes: Partial<Preferences>): Promise<Account> =>
  patch('/me/preferences', changes)
export const updateSchoolSettings = (changes: SchoolSettingsPatch): Promise<Account> =>
  patch('/school/settings', changes)
export const recordConsent = (signedBy: string, documentKey?: string): Promise<Account> =>
  post('/school/consent', { signedBy, documentKey })
export const agreeToQualityChecks = (signedBy: string): Promise<Account> =>
  post('/school/quality-consent', { signedBy })
/** Also deletes every answer box kept from this school. */
export const withdrawFromQualityChecks = (): Promise<Account> =>
  request('/school/quality-consent', { method: 'DELETE' })
export const exportMyData = (): Promise<Blob> => requestFile('/me/export', { method: 'POST' })

export const getTeam = (): Promise<Team> => request('/school/team')
/** Texts the number an invitation. They join when they sign up with it. */
export const inviteColleague = (phone: string, role: Role): Promise<Team> =>
  post('/school/invites', { phone, role })
export const cancelInvite = (inviteId: string): Promise<Team> =>
  request(`/school/invites/${encodeURIComponent(inviteId)}`, { method: 'DELETE' })
export const setMentor = (memberId: string, mentorId: string | null): Promise<Team> =>
  patch(`/school/members/${encodeURIComponent(memberId)}`, { mentorId })
/** They are signed out and see nothing of the school. Their classes go to `classesTo`. */
export const removeMember = (memberId: string, classesTo?: string): Promise<Team> =>
  post(`/school/members/${encodeURIComponent(memberId)}/remove`, { classesTo })
export const getMyInvites = (): Promise<MyInvite[]> => request('/invites')
export const acceptInvite = (inviteId: string): Promise<Account> =>
  post(`/invites/${encodeURIComponent(inviteId)}/accept`)

export const addSection = (section: NewSection): Promise<ClassSection> => post('/sections', section)
/** A preview, or with `commit` the same rows saved (only if none has an error). */
export const importStudents = (
  sectionId: string,
  csv: string,
  commit: boolean,
): Promise<ImportResult> =>
  post(`/sections/${encodeURIComponent(sectionId)}/students:import`, { csv, commit })
