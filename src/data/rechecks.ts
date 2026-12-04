import type { DiagnosticQuestion, ReCheck, ReCheckStatus, Topic } from '@/types'
import { studentId } from './classes'
import { diagnostics } from './diagnostics'

/** 5-item re-check sheets: same misconceptions as the diagnostic, new numbers. */
export const recheckQuestions: Partial<Record<Topic, DiagnosticQuestion[]>> = {
  fractions: [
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
  ],
  decimals: [
    {
      number: 1,
      prompt: 'Which is bigger, 0.6 or 0.45?',
      promptBn: '০.৬ আর ০.৪৫-এর মধ্যে কোনটি বড়?',
      correctAnswer: '0.6',
      predicted: [{ misconceptionId: 'DE-01', answer: '0.45' }],
    },
    {
      number: 2,
      prompt: 'Which is bigger, 0.3 or 0.38?',
      promptBn: '০.৩ আর ০.৩৮-এর মধ্যে কোনটি বড়?',
      correctAnswer: '0.38',
      predicted: [{ misconceptionId: 'DE-02', answer: '0.3' }],
    },
    {
      number: 3,
      prompt: '0.7 × 10 = ?',
      promptBn: '০.৭ × ১০ = ?',
      correctAnswer: '7',
      predicted: [{ misconceptionId: 'DE-03', answer: '0.70' }],
    },
    {
      number: 4,
      prompt: 'Is 8 × 0.5 bigger or smaller than 8?',
      promptBn: '৮ × ০.৫ কি ৮-এর চেয়ে বড় না ছোট?',
      correctAnswer: 'Smaller',
      predicted: [{ misconceptionId: 'DE-04', answer: 'Bigger' }],
    },
    {
      number: 5,
      prompt: '0.9 + 0.2 = ?',
      promptBn: '০.৯ + ০.২ = ?',
      correctAnswer: '1.1',
      predicted: [{ misconceptionId: 'DE-05', answer: '0.11' }],
    },
  ],
}

/**
 * Roll numbers showing each misconception after the reteach lesson. FR-05 (3 students) is not
 * re-checked by this 5-item check. Roll 22 on FR-04 is new: they did not hold it before.
 */
const stillHolding: Record<string, number[]> = {
  'FR-01': [2, 18, 27, 36],
  'FR-02': [13, 26, 38],
  'FR-03': [14, 29],
  'FR-04': [19, 22, 34],
  'FR-06': [13, 37],
}

function testById(id: string) {
  const test = diagnostics.find((t) => t.id === id)
  if (!test) throw new Error(`Test ${id} missing`)
  return test
}

function buildResults(testId: string): ReCheck['results'] {
  const test = testById(testId)
  return Object.entries(stillHolding).map(([misconceptionId, rolls]) => {
    const before = test.matches
      .filter((m) => m.misconceptionId === misconceptionId)
      .map((m) => m.studentId)
    const after = rolls.map((r) => studentId(test.sectionId, r))
    return {
      misconceptionId,
      before: before.length,
      after: after.length,
      clearedStudentIds: before.filter((id) => !after.includes(id)),
      stillHoldingStudentIds: after,
      newStudentIds: after.filter((id) => !before.includes(id)),
    }
  })
}

function draft(id: string, testId: string, date: string, status: ReCheckStatus): ReCheck {
  const test = testById(testId)
  return {
    id,
    testId,
    date,
    status,
    questions: recheckQuestions[test.topic] ?? [],
    studentsChecked: 0,
    averageScoreBefore: 0,
    averageScoreAfter: 0,
    results: [],
  }
}

function buildReCheck(): ReCheck {
  const test = testById('t-7a-fractions')
  const correct = test.answers.filter((a) => a.correct).length
  return {
    ...draft('rc-7a-fractions', test.id, '2026-12-01', 'results-in'),
    studentsChecked: 40,
    averageScoreBefore: Math.round((correct / test.answers.length) * 100),
    averageScoreAfter: 84,
    results: buildResults(test.id),
  }
}

export const rechecks: ReCheck[] = [
  buildReCheck(),
  draft('rc-7a-decimals', 't-7a-decimals', '2026-12-04', 'printed'),
  draft('rc-7b-fractions', 't-7b-fractions', '2026-12-05', 'not-printed'),
]
