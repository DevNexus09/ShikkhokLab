import type {
  DiagnosticQuestion,
  DiagnosticTest,
  MisconceptionMatch,
  StudentAnswer,
  Topic,
} from '@/types'
import { sections, studentId } from './classes'

export interface QuestionSpec extends DiagnosticQuestion {
  /** Plausible careless wrong answers that match no misconception. */
  slips: string[]
}

export interface TestSpec {
  id: string
  title: string
  topic: Topic
  sectionId: string
  date: string
  seed: number
  slipRate: number
  questions: QuestionSpec[]
  /** misconceptionId -> roll numbers of the students who hold it. */
  holders: Record<string, number[]>
  clusters: {
    id: string
    questionNumber: number
    answer: string
    rolls: number[]
    note: string
    suggestedName?: string
  }[]
  lowConfidence: { roll: number; questionNumber: number; alternatives: string[]; reason: string }[]
  recheckId?: string
}

/** Small deterministic PRNG so the "random" slips are identical on every load. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Builds a full answer grid from who-holds-what, then re-derives the misconception matches from
 * the answers alone. Headline counts are therefore always backed by actual answer evidence.
 */
export function buildTest(spec: TestSpec): DiagnosticTest {
  const section = sections.find((s) => s.id === spec.sectionId)
  if (!section) throw new Error(`Unknown section ${spec.sectionId}`)
  const rand = mulberry32(spec.seed)
  const lowKeys = new Set(spec.lowConfidence.map((l) => `${l.roll}:${l.questionNumber}`))

  const answers: StudentAnswer[] = []
  for (const student of section.students) {
    const held = Object.keys(spec.holders).filter((m) => spec.holders[m].includes(student.roll))
    for (const q of spec.questions) {
      const cluster = spec.clusters.find(
        (c) => c.questionNumber === q.number && c.rolls.includes(student.roll),
      )
      const predicted = q.predicted.find((p) => held.includes(p.misconceptionId))
      const slip =
        q.slips.length > 0 && rand() < spec.slipRate
          ? q.slips[Math.floor(rand() * q.slips.length)]
          : undefined
      const answer = cluster?.answer ?? predicted?.answer ?? slip ?? q.correctAnswer
      answers.push({
        studentId: student.id,
        questionNumber: q.number,
        answer,
        correct: answer === q.correctAnswer,
        confidence: lowKeys.has(`${student.roll}:${q.number}`) ? 'low' : 'high',
      })
    }
  }

  const matches: MisconceptionMatch[] = []
  for (const student of section.students) {
    for (const misconceptionId of Object.keys(spec.holders)) {
      const evidence = spec.questions.flatMap((q) => {
        const p = q.predicted.find((x) => x.misconceptionId === misconceptionId)
        const a = answers.find((x) => x.studentId === student.id && x.questionNumber === q.number)
        return p && a && a.answer === p.answer
          ? [{ questionNumber: q.number, studentAnswer: a.answer, predictedAnswer: p.answer }]
          : []
      })
      if (evidence.length > 0) {
        matches.push({
          studentId: student.id,
          misconceptionId,
          strength: evidence.length >= 2 ? 'strong' : 'possible',
          evidence,
        })
      }
    }
  }

  return {
    id: spec.id,
    title: spec.title,
    topic: spec.topic,
    sectionId: spec.sectionId,
    date: spec.date,
    status: 'completed',
    sheetsUploaded: section.students.length,
    questions: spec.questions.map(({ number, prompt, promptBn, correctAnswer, predicted }) => ({
      number,
      prompt,
      promptBn,
      correctAnswer,
      predicted,
    })),
    answers,
    matches,
    lowConfidence: spec.lowConfidence.map((l) => {
      const id = studentId(spec.sectionId, l.roll)
      const readAs =
        answers.find((a) => a.studentId === id && a.questionNumber === l.questionNumber)?.answer ??
        ''
      return {
        studentId: id,
        questionNumber: l.questionNumber,
        readAs,
        alternatives: l.alternatives,
        reason: l.reason,
      }
    }),
    unmatchedClusters: spec.clusters.map((c) => ({
      id: c.id,
      questionNumber: c.questionNumber,
      answer: c.answer,
      studentIds: c.rolls.map((r) => studentId(spec.sectionId, r)),
      note: c.note,
      suggestedName: c.suggestedName,
    })),
    recheckId: spec.recheckId,
  }
}
