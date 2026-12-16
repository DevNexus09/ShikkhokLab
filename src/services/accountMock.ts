/** Sign-in, onboarding and settings for the offline demo. Nothing is sent or kept on reload. */
import { SCHOOL_NAME, teachers } from '@/data/classes'
import type {
  Account,
  ClassSection,
  ImportResult,
  ImportRow,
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
import { setRollOnly } from './mockHelpers'

export const DEMO_LOGIN: boolean = true
export const DEMO_CODE: string | undefined = '123456'

const ROLE_KEY = 'shikkhok-lab.role'
const DELAY_MS = 500

const wait = <T>(value: T): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), DELAY_MS))

function storedRole(): string | null {
  try {
    return localStorage.getItem(ROLE_KEY)
  } catch {
    return null // storage blocked (private mode, sandboxed iframe)
  }
}

/** The sample teacher for a role: the first one who has it. */
function sampleAccount(role: string | null): Account {
  const teacher = teachers.find((t) => t.role === role) ?? teachers[0]
  return {
    ...teacher,
    emailVerified: true,
    onboarded: true,
    isAdmin: teacher.role === 'principal',
    isDemo: true,
    isPlatformAdmin: false,
    preferences: {
      practiceMode: 'voice',
      rollOnly: false,
      autoShare: false,
      notifyMentor: true,
      notifyRecheck: true,
      notifyWeekly: false,
      notifySms: false,
      topics: [],
    },
    deletePhotosAfterDays: 30,
    consentSignedBy: 'Md. Kamrul Hasan',
  }
}

let current: Account | undefined
let signupRole: Role = 'teacher'

function signInAs(role: Role): Account {
  try {
    localStorage.setItem(ROLE_KEY, role)
  } catch {
    // storage blocked: the role lasts until reload
  }
  current = sampleAccount(role)
  return current
}

// "Show roll numbers instead of names", for everything the demo answers with.
setRollOnly(() => current?.preferences.rollOnly ?? false)

function change(changes: Partial<Account>): Promise<Account> {
  current = { ...(current ?? sampleAccount(storedRole())), ...changes }
  return wait(current)
}

export const onSignedOut: (callback: () => void) => () => void = () => () => undefined

/** The demo is always signed in. Answers at once so pages do not flash a spinner. */
export function getAccount(): Promise<Account | null> {
  current ??= sampleAccount(storedRole())
  return Promise.resolve(current)
}
export const demoLogin = (role: Role): Promise<Account> => Promise.resolve(signInAs(role))
export const login: (email: string, password: string) => Promise<Account> = () =>
  wait(signInAs('teacher'))
export function signup(values: SignupValues): Promise<OtpChallenge> {
  signupRole = values.role
  return wait({ challengeId: 'demo' })
}
export function requestLoginCode(phone: string): Promise<OtpChallenge> {
  signupRole = 'teacher'
  return wait({ challengeId: phone })
}
export async function verifyCode(challengeId: string, code: string): Promise<Account> {
  await wait(challengeId)
  if (code !== DEMO_CODE) throw new Error(`That code is wrong. In the demo, use ${DEMO_CODE}.`)
  return signInAs(signupRole)
}
export const logoutOthers = (): Promise<{ ok: boolean }> => wait({ ok: true })
export function logout(): Promise<void> {
  signInAs('teacher')
  return Promise.resolve()
}
export const sendEmailCheck = (): Promise<void> => wait(undefined)
export const verifyEmail: (token: string) => Promise<Account> = () =>
  change({ emailVerified: true })
export const requestPasswordReset: (email: string) => Promise<void> = () => wait(undefined)
export const resetPassword: (token: string, password: string) => Promise<void> = () =>
  wait(undefined)

export const completeOnboarding = (draft: OnboardingDraft): Promise<Account> =>
  wait(signInAs(draft.role))
export const updateProfile = (changes: ProfilePatch): Promise<Account> => change(changes)
export function updatePreferences(changes: Partial<Preferences>): Promise<Account> {
  const now = current ?? sampleAccount(storedRole())
  return change({ preferences: { ...now.preferences, ...changes } })
}
export const updateSchoolSettings = ({ name, ...changes }: SchoolSettingsPatch): Promise<Account> =>
  change({ ...changes, ...(name && { school: name }) })
export const recordConsent: (signedBy: string, documentKey?: string) => Promise<Account> = (
  signedBy,
) => change({ consentSignedBy: signedBy })
export const agreeToQualityChecks = (signedBy: string): Promise<Account> =>
  change({ qualityConsentSignedBy: signedBy })
export const withdrawFromQualityChecks = (): Promise<Account> =>
  change({ qualityConsentSignedBy: undefined })
export async function exportMyData(): Promise<Blob> {
  return new Blob([JSON.stringify(await getAccount(), null, 2)], { type: 'application/json' })
}

let team: Team = {
  members: teachers.map(({ id, name, role, mentorId }) => ({
    id,
    name,
    role,
    isAdmin: role === 'principal',
    mentorId,
  })),
  invites: [],
}
function changeTeam(changes: Partial<Team>): Promise<Team> {
  team = { ...team, ...changes }
  return wait(team)
}

export const getTeam = (): Promise<Team> => wait(team)
export const inviteColleague = (phone: string, role: Role): Promise<Team> =>
  changeTeam({
    invites: [...team.invites.filter((i) => i.phone !== phone), { id: phone, phone, role }],
  })
export const cancelInvite = (inviteId: string): Promise<Team> =>
  changeTeam({ invites: team.invites.filter((i) => i.id !== inviteId) })
export const setMentor = (memberId: string, mentorId: string | null): Promise<Team> =>
  changeTeam({
    members: team.members.map((m) =>
      m.id === memberId ? { ...m, mentorId: mentorId ?? undefined } : m,
    ),
  })
export const removeMember: (memberId: string, classesTo?: string) => Promise<Team> = (memberId) =>
  changeTeam({
    members: team.members
      .filter((m) => m.id !== memberId)
      .map((m) => (m.mentorId === memberId ? { ...m, mentorId: undefined } : m)),
  })
export const getMyInvites = (): Promise<MyInvite[]> => Promise.resolve([])
export const acceptInvite: (inviteId: string) => Promise<Account> = () =>
  wait(current ?? sampleAccount(storedRole()))

export const addSection = (section: NewSection): Promise<ClassSection> =>
  wait({
    id: `${section.classLevel}${section.section}`,
    classLevel: section.classLevel,
    section: section.section,
    name: `Class ${section.classLevel} · Section ${section.section}`,
    school: SCHOOL_NAME,
    teacherId: teachers[0].id,
    students: Array.from({ length: section.students }, (_, i) => ({
      id: `${section.classLevel}${section.section}-${i + 1}`,
      roll: i + 1,
      name: `Roll ${i + 1}`,
      sectionId: `${section.classLevel}${section.section}`,
    })),
  })

/** shortcut: splits on commas only, with no quotes; the real parser is on the server. */
export const importStudents: (
  sectionId: string,
  csv: string,
  commit: boolean,
) => Promise<ImportResult> = (_sectionId, csv, commit) => {
  const [, ...lines] = csv.trim().split(/\r?\n/)
  const rows = lines.map((text, i): ImportRow => {
    const [roll = '', name = '', nameBn = ''] = text.split(',').map((c) => c.trim())
    const error = !Number(roll) ? 'Roll must be a number.' : !name ? 'Name is missing.' : undefined
    return { line: i + 2, roll, name, nameBn, status: error ? 'error' : 'update', error }
  })
  return wait({ rows, saved: commit && rows.every((r) => r.status !== 'error') })
}
