import type { HelpSnippet, SathiScript } from '@/types'
import { sections } from './classes'
import { diagnostics } from './diagnostics'
import { misconceptionBank } from './misconceptionBank'
import { practiceSessions } from './practiceSessions'
import { rechecks } from './rechecks'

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

export const sathiScripts: SathiScript[] = [
  {
    id: 'still-fr01',
    question: 'Which students still think 1/3 > 1/2?',
    keywords: ['still', '1/3', '1/2', 'fr-01', 'bigger denominator', 'এখনো'],
    answer: `After the re-check on 1 December, ${fr01.after} of 40 students in 7A still show FR-01 (${title('FR-01').toLowerCase()}): ${list(fr01.stillHoldingStudentIds.map(nameOf))}. That is down from ${fr01.before} on the 10 November diagnostic.`,
    citations: [
      { label: 'Re-check · 7A Fractions · 1 Dec', to: '/app/prove/t-7a-fractions' },
      { label: 'FR-01 in the bank', to: '/app/bank/FR-01' },
    ],
    actions: [{ label: 'Open the re-check', to: '/app/prove/t-7a-fractions' }],
  },
  {
    id: 'reteach-first',
    question: 'What should I reteach first in 7A?',
    keywords: ['reteach', 'first', 'priority', 'start', 'আগে', 'কী পড়াব'],
    answer: `Start with FR-01: ${fr7A[0].n} of 40 students hold it, and it feeds into the others. Then FR-02 (${count('t-7a-fractions', 'FR-02')} students) and FR-03 (${count('t-7a-fractions', 'FR-03')}). Your reteach pack already groups them, with a 40-minute plan.`,
    citations: [{ label: 'Find results · 7A Fractions · 10 Nov', to: '/app/find/t-7a-fractions' }],
    actions: [{ label: 'Open reteach pack', to: '/app/reteach/t-7a-fractions' }],
  },
  {
    id: 'practice-progress',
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
    question: 'What did my mentor say?',
    keywords: ['mentor', 'sultana', 'comment', 'feedback', 'মেন্টর'],
    answer:
      'Mrs. Sultana Begum reviewed sessions 2 and 3. Her main points: start with the concrete model instead of rules, use Nusrat-style "why" questions as openings, and plan a question for Mitu by name. She called session 3 "your best yet". Session 4 is waiting for her review.',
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
    citations: [{ label: 'Find results · 7A Decimals · 24 Nov', to: '/app/find/t-7a-decimals' }],
    actions: [{ label: 'Open decimals results', to: '/app/find/t-7a-decimals' }],
  },
  {
    id: 'compare-7b',
    question: 'How does 7B compare with 7A on fractions?',
    keywords: ['7b', 'compare', 'section b', 'difference', 'তুলনা'],
    answer: `7B shows less FR-01 (${count('t-7b-fractions', 'FR-01')} vs ${count('t-7a-fractions', 'FR-01')}) but more FR-02 (${count('t-7b-fractions', 'FR-02')} vs ${count('t-7a-fractions', 'FR-02')}) and FR-04 (${count('t-7b-fractions', 'FR-04')} vs ${count('t-7a-fractions', 'FR-04')}). So in 7B, start with "add across" rather than comparing.`,
    citations: [
      { label: 'Find results · 7A Fractions', to: '/app/find/t-7a-fractions' },
      { label: 'Find results · 7B Fractions', to: '/app/find/t-7b-fractions' },
    ],
    actions: [{ label: 'Open 7B results', to: '/app/find/t-7b-fractions' }],
  },
  {
    id: 'unmatched',
    question: 'What are the unnamed answer clusters?',
    keywords: ['unmatched', 'cluster', 'unnamed', 'new pattern', '1/6', '2/15'],
    answer: `Two patterns in 7A Fractions do not match anything in the bank yet: ${cluster.map((c) => `${c.studentIds.length} students wrote "${c.answer}" for Q${c.questionNumber} (${c.note.toLowerCase().replace(/\.$/, '')})`).join('; ')}. Naming them adds them to your school's bank.`,
    citations: [{ label: 'Find results · 7A Fractions', to: '/app/find/t-7a-fractions' }],
    actions: [{ label: 'Review clusters', to: '/app/find/t-7a-fractions' }],
  },
  {
    id: 'photos',
    question: 'How do I take good photos of answer sheets?',
    keywords: ['photo', 'camera', 'picture', 'upload', 'blurry', 'ছবি'],
    answer:
      'Lay the sheets flat on a desk near a window, hold the phone straight above, and fit the whole sheet including the QR corner. One sheet per photo. Blurry or tilted sheets are flagged as "low confidence" for you to check.',
    citations: [{ label: 'Help: photographing sheets' }],
    actions: [{ label: 'New diagnostic', to: '/app/find/new' }],
  },
  {
    id: 'share-mentor',
    question: 'How do I share a practice with my mentor?',
    keywords: ['share', 'send', 'শেয়ার'],
    answer:
      'Open the session feedback and choose "Share with mentor". Your mentor sees the replay, the coach scores and the key moments, and can comment at any timestamp. Nothing is shared with the principal.',
    citations: [{ label: 'Help: mentor review' }],
    actions: [{ label: 'Open latest feedback', to: '/app/practise/feedback/ps-04' }],
  },
]

export const SATHI_FALLBACK =
  "I don't know. That isn't in your class data or the misconception bank. Try asking about your tests, students, practice sessions or a misconception like FR-01."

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
