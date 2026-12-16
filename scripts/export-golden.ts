/**
 * Writes the mock's raw sample data to backend/fixtures/seed/ (what the backend loads) and what
 * every read function in src/services/mockApi.ts returns to backend/fixtures/golden/ (what the
 * backend must return for that seed data). See docs/PRODUCTION_PLAN.md.
 *
 * Run: npm run golden   (output is deterministic, so a second run gives no git diff)
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { SimConfig } from '@/features/practise/simulation'
import type { ClassMove, Role, TeacherLine, Topic } from '@/types'

// mockApi reads ?demoError from the URL; give it an empty one outside the browser.
Object.assign(globalThis, { window: { location: { search: '' } } })
const api = await import('@/services/mockApi')

const OUT_DIR = fileURLToPath(new URL('../backend/fixtures/golden/', import.meta.url))
const SEED_DIR = fileURLToPath(new URL('../backend/fixtures/seed/', import.meta.url))
const ROLES: Role[] = ['teacher', 'newTeacher', 'mentor', 'principal']

type Job = [name: string, load: () => Promise<unknown>]

/** For calls that legitimately 404 for some ids (e.g. tests without a reteach pack). */
async function orNull(load: () => Promise<unknown>): Promise<unknown> {
  try {
    return await load()
  } catch (error) {
    if (error instanceof Error && error.message.endsWith('was not found.')) return null
    throw error
  }
}

/** The printed sheet's geometry, for the code that reads photos of it. */
async function exportSheetLayout(): Promise<void> {
  const { SHEET_LAYOUT } = await import('@/lib/sheetLayout')
  const path = fileURLToPath(new URL('../backend/app/pipeline/sheet_layout.json', import.meta.url))
  await writeFile(path, JSON.stringify(SHEET_LAYOUT, null, 2) + '\n', 'utf8')
}

/**
 * What the scripted classroom does over 10 made-up lessons of 20 lines, and in the demo autopilot's
 * lesson. The backend's engine (app/domain/classroom_engine.py) must do exactly the same.
 */
async function exportClassroomCases(): Promise<void> {
  const { createSim, respond, STUDENT_ORDER } = await import('@/features/practise/simulation')
  const { simScript } = await import('@/data/simScript')
  const { personas } = await import('@/data/personas')
  type Seats = Parameters<typeof createSim>[0]
  type Line = { text: string; move?: ClassMove; t: number }
  const names = Object.fromEntries(personas.map((p) => [p.id, p.name])) as SimConfig['names']

  const play = (seats: Seats, lines: Line[]) => {
    let state = createSim(seats)
    const turns = lines.map((line) => {
      const after = respond(state, line, { script: simScript, names })
      state = after.state
      return { ...line, state, replies: after.replies, notes: after.notes }
    })
    return { seats, turns }
  }

  const spoken = (l: TeacherLine) => (l.bn === l.en ? l.bn : `${l.bn} ${l.en}`)
  const texts = [
    ...[...simScript.spoken, ...simScript.autopilot, ...Object.values(simScript.moves)].map(spoken),
    'Because the pieces are smaller.',
    'Good.',
    'Rafi and Tanvir, what if we draw it?',
    'মিতু, কারণটা বলো।',
    'Everyone, hands up!',
  ]
  const moves = [...(Object.keys(simScript.moves) as ClassMove[]), ...Array<undefined>(10)]
  let seed = 7
  const pick = <T>(xs: T[]): T => {
    seed = (seed * 48271) % 2147483647
    return xs[seed % xs.length]
  }
  const lessons = Array.from({ length: 10 }, (_, i) => {
    const some = STUDENT_ORDER.filter(() => pick([true, true, false]))
    const seats = i % 3 ? Object.fromEntries(some.map((p) => [p, pick(['FR-01', 'DE-02'])])) : {}
    const lines = Array.from({ length: 20 }, (_, n) => ({
      text: pick(texts),
      move: pick(moves),
      t: n * 9,
    }))
    return play(seats, lines)
  })
  const autopilot = play(
    {},
    simScript.autopilot.map((l) => ({ text: spoken(l), move: l.move, t: l.at })),
  )
  const path = fileURLToPath(new URL('../backend/fixtures/classroom_cases.json', import.meta.url))
  await writeFile(path, JSON.stringify({ lessons, autopilot }) + '\n', 'utf8')
}

/** The inputs behind the mock, one JSON file per group, for backend/app/db/seed.py. */
async function exportSeed(): Promise<number> {
  const classes = await import('@/data/classes')
  const dashboard = await import('@/data/dashboard')
  const mentor = await import('@/data/mentor')
  const rechecks = await import('@/data/rechecks')
  const reteach = await import('@/data/reteachPacks')
  const sathi = await import('@/data/sathi')
  const files: Record<string, unknown> = {
    school: {
      name: classes.SCHOOL_NAME,
      demoDefaultUserId: classes.CURRENT_TEACHER_ID,
      newTeacherTargetSessions: dashboard.NEW_TEACHER_TARGET_SESSIONS,
    },
    teachers: classes.teachers,
    sections: classes.sections,
    bank: (await import('@/data/misconceptionBank')).misconceptionBank,
    personas: (await import('@/data/personas')).personas,
    diagnostics: (await import('@/data/diagnostics')).diagnostics,
    sessions: (await import('@/data/practiceSessions')).practiceSessions,
    shareNotes: mentor.shareNotes,
    rechecks: rechecks.rechecks,
    recheckQuestions: rechecks.recheckQuestions,
    reteachPacks: reteach.reteachPacks,
    reteachBangla: reteach.reteachBangla,
    notifications: (await import('@/data/notifications')).notifications,
    // Figures the mock invents rather than computes; Phase 5 replaces them with real rollups.
    snapshots: {
      principalStats: (await import('@/data/principal')).principalStats,
      classTrend: dashboard.classTrend,
      teachingMoves: dashboard.teachingMoves,
      mentorAgreement: mentor.mentorAgreement,
      newTeacherReadiness: (await import('@/data/readiness')).newTeacherReadiness,
    },
    content: {
      simScript: (await import('@/data/simScript')).simScript,
      sathiScripts: sathi.sathiScripts,
      sathiFallback: sathi.SATHI_FALLBACK,
      sathiPrincipalOnly: sathi.SATHI_PRINCIPAL_ONLY,
      sathiSuggested: sathi.SATHI_SUGGESTED,
      sathiSuggestedPrincipal: sathi.SATHI_SUGGESTED_PRINCIPAL,
      helpSnippets: sathi.helpSnippets,
    },
  }
  await writeJsonDir(SEED_DIR, Object.entries(files))
  return Object.keys(files).length
}

async function writeJsonDir(dir: string, entries: [string, unknown][]): Promise<void> {
  await mkdir(dir, { recursive: true })
  for (const file of await readdir(dir)) {
    if (file.endsWith('.json')) await rm(dir + file)
  }
  for (const [name, value] of entries) {
    await writeFile(`${dir}${name}.json`, JSON.stringify(value, null, 2) + '\n', 'utf8')
  }
}

async function main(): Promise<void> {
  const [tests, sessions, bank, classes, rechecks] = await Promise.all([
    api.getTests(),
    api.getSessions(),
    api.getBank(),
    api.getClasses(),
    api.getReChecks(),
  ])
  const topics = [...new Set(tests.map((t) => t.topic))].sort() as Topic[]

  const jobs: Job[] = [
    ['getCurrentTeacher', api.getCurrentTeacher],
    ['getTeachers', api.getTeachers],
    ['getNotifications', api.getNotifications],
    ['getClasses', api.getClasses],
    ['getPersonas', api.getPersonas],
    ['getBank', api.getBank],
    ['getTests', api.getTests],
    ['getReadiness', api.getReadiness],
    ['getSessions', api.getSessions],
    ['getPracticeProgress', api.getPracticeProgress],
    ['getSimScript', api.getSimScript],
    ['getReChecks', api.getReChecks],
    ['getMentorInbox', api.getMentorInbox],
    ['getMentor', api.getMentor],
    ['getMentorAgreement', api.getMentorAgreement],
    ['getPrincipalStats', api.getPrincipalStats],
    ['getPrincipalSummary', api.getPrincipalSummary],
    ['getTeacherDashboard', api.getTeacherDashboard],
    ['getHelpSnippets', api.getHelpSnippets],
    ...classes.map((c): Job => [`getClass.${c.id}`, () => api.getClass(c.id)]),
    ...bank.flatMap((m): Job[] => [
      [`getBankEntry.${m.id}`, () => api.getBankEntry(m.id)],
      [`getBankSightings.${m.id}`, () => api.getBankSightings(m.id)],
    ]),
    ...topics.map((t): Job => [`getSheetQuestions.${t}`, () => api.getSheetQuestions(t)]),
    ...tests.flatMap((t): Job[] => [
      [`getTest.${t.id}`, () => api.getTest(t.id)],
      [`getCheckResults.${t.id}`, () => api.getCheckResults(t.id)],
      [`getReteachPack.${t.id}`, () => orNull(() => api.getReteachPack(t.id))],
      [`rewriteReteachInBangla.${t.id}`, () => orNull(() => api.rewriteReteachInBangla(t.id))],
      [`getReCheckDraft.${t.id}`, () => api.getReCheckDraft(t.id)],
    ]),
    ...rechecks.flatMap(({ recheck }): Job[] => [
      [`getReCheck.${recheck.testId}`, () => api.getReCheck(recheck.testId)],
      [
        `getProveResults.${recheck.testId}`,
        () => orNull(() => api.getProveResults(recheck.testId)),
      ],
    ]),
    // The live session id ('s-new') is left out: its date is "today", so it is not deterministic.
    ...sessions.map((s): Job => [`getSession.${s.id}`, () => api.getSession(s.id)]),
    ...ROLES.map((r): Job => [`getSathiSuggestions.${r}`, () => api.getSathiSuggestions(r)]),
  ]

  const results = await Promise.all(jobs.map(async ([name, load]) => [name, await load()] as const))
  const found = results.filter(([, value]) => value !== null) as [string, unknown][]
  await writeJsonDir(OUT_DIR, found)
  const seedFiles = await exportSeed()
  await exportSheetLayout()
  await exportClassroomCases()
  process.stdout.write(
    `Wrote ${found.length} golden files and ${seedFiles} seed files to backend/fixtures/\n`,
  )
}

await main()
