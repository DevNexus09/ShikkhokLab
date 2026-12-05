import type { HelpSnippet, SathiScript } from '@/types'
import { sections } from './classes'
import { diagnostics } from './diagnostics'
import { misconceptionBank } from './misconceptionBank'
import { practiceSessions } from './practiceSessions'
import { principalStats } from './principal'
import { rechecks } from './rechecks'
import { reteachPacks } from './reteachPacks'

// Sathi only answers from the teacher's own data and the bank, so its scripted answers are
// assembled from the same mock data the screens show.

const nameOf = (id: string) =>
  sections.flatMap((s) => s.students).find((s) => s.id === id)?.name ?? id
const list = (xs: string[]) =>
  xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
const test = (id: string) => diagnostics.find((t) => t.id === id)!
const count = (testId: string, m: string) =>
  test(testId).matches.filter((x) => x.misconceptionId === m).length
const title = (m: string) => misconceptionBank.find((b) => b.id === m)?.title.en ?? m

const recheck = rechecks[0]
const fr01 = recheck.results.find((r) => r.misconceptionId === 'FR-01')!
const scores = practiceSessions.map((p) => p.coachScore.overall)
const inclusion = practiceSessions.map(
  (p) => p.coachScore.items.find((i) => i.key === 'inclusion')!.score,
)
const mituTurns = practiceSessions.map(
  (p) => p.transcript.filter((t) => t.speaker === 'mitu').length,
)
const ranked7A = (testId: string) =>
  [...new Set(test(testId).matches.map((m) => m.misconceptionId))]
    .map((m) => ({ m, n: count(testId, m) }))
    .sort((a, b) => b.n - a.n)
const fr7A = ranked7A('t-7a-fractions')
const de7A = ranked7A('t-7a-decimals')
const cluster = test('t-7a-fractions').unmatchedClusters
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const classSize = (testId: string) => new Set(test(testId).answers.map((a) => a.studentId)).size

const t7A = test('t-7a-fractions')
const t7B = test('t-7b-fractions')
const rc7B = rechecks.find((r) => r.testId === t7B.id)!
const pack7B = reteachPacks.find((p) => p.testId === t7B.id)!
const groups7B = pack7B.groups.filter((g) => g.misconceptionId)
const fr02 = misconceptionBank.find((b) => b.id === 'FR-02')!
const findSource = (t: typeof t7A, section: string) => ({
  label: `Check results, ${section} Fractions, ${day(t.date)}`,
  to: `/app/check/${t.id}`,
})

export const sathiScripts: SathiScript[] = [
  {
    id: 'still-fr01',
    question: 'Which students still think 1/3 > 1/2?',
    keywords: ['still', '1/3', '1/2', 'fr-01', 'bigger denominator', 'এখনো'],
    teacherOnly: true,
    answer: `After the re-check on ${day(rechecks[0].date)}, ${fr01.after} of ${classSize(t7A.id)} students in 7A still show FR-01 (${title('FR-01').toLowerCase()}). That is down from ${fr01.before} on the ${day(t7A.date)} diagnostic.`,
    students: fr01.stillHoldingStudentIds.map(nameOf),
    citations: [
      {
        label: `Re-check, 7A Fractions, ${day(rechecks[0].date)}`,
        to: '/app/prove/t-7a-fractions',
      },
      findSource(t7A, '7A'),
    ],
    actions: [{ label: 'Open the re-check', to: '/app/prove/t-7a-fractions' }],
  },
  {
    id: 'recheck-7b',
    question: 'How did Section B do on the re-check?',
    keywords: ['section b', '7b', 're-check', 'recheck', 'পুনঃযাচাই'],
    answer: `7B has not taken the re-check yet (it is marked "${rc7B.status.replace('-', ' ')}"), so there is no "after" to show. This is where 7B started on the ${day(t7B.date)} diagnostic:`,
    table: {
      columns: ['Misconception', `Students (of ${classSize(t7B.id)})`],
      rows: ranked7A(t7B.id).map(({ m, n }) => [`${m} ${title(m)}`, String(n)]),
    },
    citations: [findSource(t7B, '7B'), { label: 'Re-checks', to: '/app/prove' }],
    actions: [{ label: 'Go to re-checks', to: '/app/prove' }],
  },
  {
    id: 'why-add-denominators',
    question: 'Why do students add the denominators, and how do I fix it?',
    keywords: ['denominator', 'add the', 'fix', 'হর'],
    answer: `They read a fraction as two separate whole numbers, so they use the rule they already trust: add the tops, add the bottoms. 1/2 + 1/3 = 2/5 looks fine to them because they are not thinking about the size of the pieces.\n\nTo fix it, let the rule break itself first: by their method 1/2 + 1/2 = 2/4, which is still a half, and two halves can't make a half. Then use strips: halves and thirds are different-sized pieces, so cut both into sixths (3/6 + 2/6 = 5/6). Only then name the rule: make the pieces the same size before adding.\n\nIn your classes, ${count(t7A.id, 'FR-02')} students in 7A and ${count(t7B.id, 'FR-02')} in 7B hold FR-02.`,
    citations: [
      { label: 'Misconception Bank FR-02', to: '/app/bank/FR-02' },
      { label: `NCTB Class ${fr02.nctb.classLevel}, ${fr02.nctb.chapter}` },
    ],
    actions: [{ label: 'Practise FR-02', to: '/app/practise' }],
  },
  {
    id: 'make-reteach-7b',
    question: 'Make a Reteach pack for Section B',
    keywords: ['make', 'create', 'reteach pack', 'section b', '7b', 'বানাও'],
    teacherOnly: true,
    answer: `7B's diagnostic on ${day(t7B.date)} found ${groups7B.length} misconceptions worth grouping: ${list(groups7B.map((g) => g.misconceptionId ?? ''))}.`,
    confirm: {
      prompt: `I will create a Reteach pack for 7B Fractions with ${groups7B.length} groups. Confirm?`,
      working: 'Grouping students and writing the lesson plan…',
      done: 'Your Reteach pack for 7B Fractions is ready.',
      action: { label: 'Open the 7B pack', to: `/app/reteach/${t7B.id}` },
    },
    citations: [findSource(t7B, '7B')],
    actions: [],
  },
  {
    id: 'start-practice-decimals',
    question: 'Start a practice on decimals with a difficult class',
    keywords: ['start a practice', 'practice on', 'difficult', 'decimals'],
    teacherOnly: true,
    answer: `In 7A the most common decimals misconception is ${de7A[0].m}, "${title(de7A[0].m)}", so the class will include students who hold it.`,
    confirm: {
      prompt:
        'I will open a practice on Decimals with a Difficult class: students defend wrong ideas and talk over each other. Confirm?',
      working: 'Seating five students…',
      done: 'Your classroom is ready.',
      action: {
        label: 'Enter classroom',
        to: '/app/practise/session/new',
        state: { topic: 'decimals', difficulty: 'difficult' },
      },
    },
    citations: [
      {
        label: `Check results, 7A Decimals, ${day(test('t-7a-decimals').date)}`,
        to: '/app/check/t-7a-decimals',
      },
    ],
    actions: [],
  },
  {
    id: 'school-overview',
    question: 'How is the school doing on misconceptions?',
    keywords: ['school', 'overall', 'all sections', 'principal', 'স্কুল'],
    answer: `${principalStats.schoolName}: ${principalStats.teacherCount} teachers, ${principalStats.sectionCount} sections and ${principalStats.studentCount} students ran ${principalStats.testsThisTerm} diagnostics this term. On average ${principalStats.averageClearRate}% of misconceptions cleared by the re-check. The most widespread:`,
    table: {
      columns: ['Misconception', 'Sections'],
      rows: principalStats.topMisconceptions
        .slice(0, 3)
        .map((t) => [`${t.misconceptionId} ${title(t.misconceptionId)}`, String(t.sectionsSeen)]),
    },
    citations: [{ label: 'School overview', to: '/app/principal' }],
    actions: [],
  },
  {
    id: 'reteach-first',
    teacherOnly: true,
    question: 'What should I reteach first in 7A?',
    keywords: ['reteach', 'first', 'priority', 'start', 'আগে', 'কী পড়াব'],
    answer: `Start with FR-01: ${fr7A[0].n} of 40 students hold it, and it feeds into the others. Then FR-02 (${count('t-7a-fractions', 'FR-02')} students) and FR-03 (${count('t-7a-fractions', 'FR-03')}). Your reteach pack already groups them, with a 40-minute plan.`,
    citations: [
      { label: 'Check results · 7A Fractions · 10 Nov', to: '/app/check/t-7a-fractions' },
    ],
    actions: [{ label: 'Open reteach pack', to: '/app/reteach/t-7a-fractions' }],
  },
  {
    id: 'practice-progress',
    teacherOnly: true,
    question: 'How have my practice sessions improved?',
    keywords: ['practice', 'practise', 'score', 'improve', 'progress', 'coach', 'অনুশীলন'],
    answer: `Your coach score went ${scores.join(' → ')} over ${scores.length} sessions. The biggest gain is inclusion of all students (${inclusion[0]} → ${inclusion[inclusion.length - 1]}). Your next step from the coach: ${practiceSessions[practiceSessions.length - 1].coachScore.nextStep}`,
    citations: practiceSessions.map((p, i) => ({
      label: `Session ${i + 1} · ${p.date}`,
      to: `/app/practise/feedback/${p.id}`,
    })),
    actions: [{ label: 'See my dashboard', to: '/app/dashboard' }],
  },
  {
    id: 'mentor-said',
    teacherOnly: true,
    question: 'What did my mentor say?',
    keywords: ['mentor', 'sultana', 'comment', 'feedback', 'মেন্টর'],
    answer:
      'Mrs. Shirin Akter reviewed sessions 2 and 3. Her main points: start with the concrete model instead of rules, use Nusrat-style "why" questions as openings, and plan a question for Mitu by name. She called session 3 "your best yet". Session 4 is waiting for her review.',
    citations: [
      { label: 'Mentor review · Session 2', to: '/app/practise/feedback/ps-02' },
      { label: 'Mentor review · Session 3', to: '/app/practise/feedback/ps-03' },
    ],
    actions: [{ label: 'Open session 3 feedback', to: '/app/practise/feedback/ps-03' }],
  },
  {
    id: 'explain-fr02',
    question: "How do I explain why 1/2 + 1/3 isn't 2/5?",
    keywords: ['2/5', 'add across', 'adding', 'addition', 'fr-02', 'যোগ'],
    answer: `Don't start with the LCM. Ask a student to use their method on 1/2 + 1/2: they get 2/4, which is still a half. Two halves can't make a half. Then ask what size of piece can make both a half and a third (sixths). This worked for Rafi in your session 3 at 00:44.`,
    citations: [
      { label: 'FR-02 clearing moves', to: '/app/bank/FR-02' },
      { label: 'Session 3 · 00:44', to: '/app/practise/feedback/ps-03' },
    ],
    actions: [{ label: 'Practise FR-02', to: '/app/practise' }],
  },
  {
    id: 'quiet-students',
    teacherOnly: true,
    question: 'How do I get quiet students to speak?',
    keywords: ['quiet', 'shy', 'mitu', 'silent', 'speak', 'include', 'চুপ'],
    answer: `In your practice, Mitu spoke ${mituTurns.join(', ')} times across sessions 1 to 4. The change came when you asked her by name with a question she could answer ("Mitu, is this 1/3?"). Plan one named question per quiet student before class, and follow a right answer with "why?".`,
    citations: [{ label: 'Session 3 · Mitu, by name', to: '/app/practise/feedback/ps-03' }],
    actions: [{ label: 'Start a practice', to: '/app/practise' }],
  },
  {
    id: 'decimals-7a',
    question: 'What is the most common decimals misconception in 7A?',
    keywords: ['decimal', 'decimals', 'দশমিক', 'de-'],
    answer: `${de7A[0].m}, "${title(de7A[0].m)}": ${de7A[0].n} of 40 students. Close behind is ${de7A[1].m}, "${title(de7A[1].m)}" (${de7A[1].n}). Both come from carrying whole-number habits into decimals.`,
    citations: [{ label: 'Check results · 7A Decimals · 24 Nov', to: '/app/check/t-7a-decimals' }],
    actions: [{ label: 'Open decimals results', to: '/app/check/t-7a-decimals' }],
  },
  {
    id: 'compare-7b',
    question: 'How does 7B compare with 7A on fractions?',
    keywords: ['7b', 'compare', 'section b', 'difference', 'তুলনা'],
    answer: `7B shows less FR-01 (${count('t-7b-fractions', 'FR-01')} vs ${count('t-7a-fractions', 'FR-01')}) but more FR-02 (${count('t-7b-fractions', 'FR-02')} vs ${count('t-7a-fractions', 'FR-02')}) and FR-04 (${count('t-7b-fractions', 'FR-04')} vs ${count('t-7a-fractions', 'FR-04')}). So in 7B, start with "add across" rather than comparing.`,
    citations: [
      { label: 'Check results · 7A Fractions', to: '/app/check/t-7a-fractions' },
      { label: 'Check results · 7B Fractions', to: '/app/check/t-7b-fractions' },
    ],
    actions: [{ label: 'Open 7B results', to: '/app/check/t-7b-fractions' }],
  },
  {
    id: 'unmatched',
    teacherOnly: true,
    question: 'What are the unnamed answer clusters?',
    keywords: ['unmatched', 'cluster', 'unnamed', 'new pattern', '1/6', '2/15'],
    answer: `Two patterns in 7A Fractions do not match anything in the bank yet: ${cluster.map((c) => `${c.studentIds.length} students wrote "${c.answer}" for Q${c.questionNumber} (${c.note.toLowerCase().replace(/\.$/, '')})`).join('; ')}. Naming them adds them to your school's bank.`,
    citations: [{ label: 'Check results · 7A Fractions', to: '/app/check/t-7a-fractions' }],
    actions: [{ label: 'Review clusters', to: '/app/check/t-7a-fractions' }],
  },
  {
    id: 'photos',
    question: 'How do I take good photos of answer sheets?',
    keywords: ['photo', 'camera', 'picture', 'upload', 'blurry', 'ছবি'],
    answer:
      'Lay the sheets flat on a desk near a window, hold the phone straight above, and fit the whole sheet including the QR corner. One sheet per photo. Blurry or tilted sheets are flagged as "low confidence" for you to check.',
    citations: [{ label: 'Help: photographing sheets' }],
    actions: [{ label: 'New diagnostic', to: '/app/check/new' }],
  },
  {
    id: 'share-mentor',
    question: 'How do I share a session with my mentor?',
    keywords: ['share', 'send', 'with my mentor', 'শেয়ার'],
    answer:
      'Open the session feedback and choose "Share with mentor". Your mentor sees the replay, the coach scores and the key moments, and can comment at any timestamp. Nothing is shared with the principal.',
    citations: [{ label: 'Help: mentor review' }],
    actions: [{ label: 'Open latest feedback', to: '/app/practise/feedback/ps-04' }],
  },
]

export const SATHI_FALLBACK =
  "I don't know. This isn't in your class data, the bank or the help pages."

export const helpSnippets: HelpSnippet[] = [
  {
    id: 'help-photos',
    title: 'Photographing answer sheets',
    body: 'Flat, well lit, phone straight above, one sheet per photo. Low-confidence reads are flagged for you to confirm.',
    keywords: ['photo', 'camera', 'upload'],
  },
  {
    id: 'help-print',
    title: 'Printing the diagnostic',
    body: 'Each diagnostic is one A4 page with 10 questions and a roll-number box. Print one per student.',
    keywords: ['print', 'sheet', 'a4'],
  },
  {
    id: 'help-recheck',
    title: 'Running a re-check',
    body: 'A re-check is 5 questions targeting the misconceptions you retaught. Run it a few days after your reteach lesson.',
    keywords: ['recheck', 're-check', 'prove'],
  },
  {
    id: 'help-mentor',
    title: 'Mentor review',
    body: 'Share a practice replay with your mentor. They can comment at timestamps and adjust the coach score.',
    keywords: ['mentor', 'share', 'review'],
  },
  {
    id: 'help-privacy',
    title: 'Who sees what',
    body: 'Your principal sees school-wide numbers only. Practice sessions are private unless you share them with your mentor.',
    keywords: ['privacy', 'principal', 'private'],
  },
]

export const SATHI_PRINCIPAL_ONLY = 'Principals see school-level figures only.'

/** Empty-state chips, in this order. */
export const SATHI_SUGGESTED = [
  'still-fr01',
  'recheck-7b',
  'why-add-denominators',
  'make-reteach-7b',
  'start-practice-decimals',
  'share-mentor',
]
export const SATHI_SUGGESTED_PRINCIPAL = ['school-overview', 'recheck-7b', 'why-add-denominators']
