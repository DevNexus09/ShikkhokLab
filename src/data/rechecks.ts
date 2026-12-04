import type { DiagnosticQuestion, ReCheck } from '@/types'
import { studentId } from './classes'
import { diagnostics } from './diagnostics'

const questions: DiagnosticQuestion[] = [
  {
    number: 1,
    prompt: 'Which is bigger, 1/6 or 1/8?',
    promptBn: '১/৬ আর ১/৮-এর মধ্যে কোনটি বড়?',
    correctAnswer: '1/6',
    predicted: [{ misconceptionId: 'FR-01', answer: '1/8' }],
  },
  {
    number: 2,
    prompt: '1/4 + 1/2 = ?',
    promptBn: '১/৪ + ১/২ = ?',
    correctAnswer: '3/4',
    predicted: [{ misconceptionId: 'FR-02', answer: '2/6' }],
  },
  {
    number: 3,
    prompt: 'A circle is cut into 4 pieces of different sizes, 1 shaded. Is 1/4 shaded?',
    promptBn: 'একটি বৃত্তকে ৪টি অসমান টুকরো করা হলো, ১টি রং করা। ১/৪ কি রং করা?',
    correctAnswer: 'No',
    predicted: [{ misconceptionId: 'FR-03', answer: 'Yes' }],
  },
  {
    number: 4,
    prompt: '3/5 = ?/10',
    promptBn: '৩/৫ = ?/১০',
    correctAnswer: '6',
    predicted: [{ misconceptionId: 'FR-04', answer: '8' }],
  },
  {
    number: 5,
    prompt: '2 × 3/7 = ?',
    promptBn: '২ × ৩/৭ = ?',
    correctAnswer: '6/7',
    predicted: [{ misconceptionId: 'FR-06', answer: '6/14' }],
  },
]

/** Roll numbers still showing each misconception after the reteach lesson. FR-05 (3 students) is not re-checked by this 5-item check. */
const stillHolding: Record<string, number[]> = {
  'FR-01': [2, 18, 27, 36],
  'FR-02': [13, 26, 38],
  'FR-03': [14, 29],
  'FR-04': [19, 34],
  'FR-06': [13, 37],
}

function buildReCheck(): ReCheck {
  const test = diagnostics.find((t) => t.id === 't-7a-fractions')
  if (!test) throw new Error('7A fractions test missing')
  const results = Object.entries(stillHolding).map(([misconceptionId, rolls]) => {
    const before = test.matches
      .filter((m) => m.misconceptionId === misconceptionId)
      .map((m) => m.studentId)
    const still = rolls.map((r) => studentId('7A', r))
    return {
      misconceptionId,
      before: before.length,
      after: still.length,
      clearedStudentIds: before.filter((id) => !still.includes(id)),
      stillHoldingStudentIds: still,
    }
  })
  const correct = test.answers.filter((a) => a.correct).length
  return {
    id: 'rc-7a-fractions',
    testId: test.id,
    date: '2026-12-01',
    questions,
    studentsChecked: 40,
    averageScoreBefore: Math.round((correct / test.answers.length) * 100),
    averageScoreAfter: 84,
    results,
  }
}

export const rechecks: ReCheck[] = [buildReCheck()]
