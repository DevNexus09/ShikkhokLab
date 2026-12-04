import type { PrincipalStats, SectionTopicRate, Topic } from '@/types'
import { SCHOOL_NAME } from './classes'
import { diagnostics } from './diagnostics'
import { practiceSessions } from './practiceSessions'

/** % of a section holding at least one misconception, from a real diagnostic where we have one. */
function measuredRate(sectionId: string, topic: Topic): number | undefined {
  const test = diagnostics.find((t) => t.sectionId === sectionId && t.topic === topic)
  if (!test) return undefined
  const holders = new Set(test.matches.map((m) => m.studentId))
  return Math.round((holders.size / test.sheetsUploaded) * 100)
}

// Aggregates only: other teachers' sections come from their own (not modelled) diagnostics.
const reported: [
  sectionId: string,
  classLevel: number,
  fractions: number,
  decimals: number,
  ratio: number,
][] = [
  ['6A', 6, 58, 49, 0],
  ['6B', 6, 63, 52, 0],
  ['7A', 7, 0, 0, 44],
  ['7B', 7, 0, 61, 47],
  ['7C', 7, 72, 66, 53],
  ['8A', 8, 34, 31, 38],
  ['8B', 8, 29, 35, 41],
  ['8C', 8, 41, 39, 45],
]

const topics: Topic[] = ['fractions', 'decimals', 'ratio']

const misconceptionRates: SectionTopicRate[] = reported.flatMap(
  ([sectionId, classLevel, ...rates]) =>
    topics
      .map((topic, i) => ({
        sectionId,
        classLevel,
        topic,
        rate: measuredRate(sectionId, topic) ?? rates[i],
      }))
      // 0 = topic not yet assessed in that section
      .filter((r) => r.rate > 0),
)

const ashishSeconds = practiceSessions.reduce((s, p) => s + p.durationSec, 0)

export const principalStats: PrincipalStats = {
  schoolName: SCHOOL_NAME,
  teacherCount: 6,
  sectionCount: 8,
  studentCount: 320,
  testsThisTerm: 14,
  averageClearRate: 68,
  misconceptionRates,
  practiceHours: [
    {
      teacherId: 'tch-ashish',
      teacherName: 'Ashish Roy',
      isNewTeacher: true,
      hours: Math.round((ashishSeconds / 3600) * 10) / 10,
      sessions: practiceSessions.length,
    },
    {
      teacherId: 'tch-tanzila',
      teacherName: 'Tanzila Rahman',
      isNewTeacher: true,
      hours: 1.4,
      sessions: 11,
    },
    {
      teacherId: 'tch-farhana',
      teacherName: 'Farhana Akter',
      isNewTeacher: true,
      hours: 0.9,
      sessions: 7,
    },
    {
      teacherId: 'tch-habib',
      teacherName: 'Habibur Rahman',
      isNewTeacher: true,
      hours: 0.5,
      sessions: 4,
    },
    {
      teacherId: 'tch-sultana',
      teacherName: 'Sultana Begum',
      isNewTeacher: false,
      hours: 0.2,
      sessions: 2,
    },
    {
      teacherId: 'tch-rezaul',
      teacherName: 'Rezaul Karim',
      isNewTeacher: false,
      hours: 0,
      sessions: 0,
    },
  ],
  monthlyTrend: [
    { month: '2026-07', misconceptionRate: 46, practiceHours: 0, rechecksRun: 0 },
    { month: '2026-08', misconceptionRate: 45, practiceHours: 0, rechecksRun: 0 },
    { month: '2026-09', misconceptionRate: 43, practiceHours: 0.4, rechecksRun: 1 },
    { month: '2026-10', misconceptionRate: 39, practiceHours: 1.1, rechecksRun: 2 },
    { month: '2026-11', misconceptionRate: 34, practiceHours: 1.6, rechecksRun: 4 },
    { month: '2026-12', misconceptionRate: 31, practiceHours: 0.2, rechecksRun: 1 },
  ],
  topMisconceptions: [
    { misconceptionId: 'FR-01', sectionsSeen: 7 },
    { misconceptionId: 'FR-02', sectionsSeen: 6 },
    { misconceptionId: 'DE-04', sectionsSeen: 6 },
    { misconceptionId: 'DE-01', sectionsSeen: 5 },
    { misconceptionId: 'RA-01', sectionsSeen: 4 },
  ],
}
