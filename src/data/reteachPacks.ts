import type { ReteachPack, StudentGroup, Worksheet } from '@/types'
import { diagnostics } from './diagnostics'

/** Each student goes to the group for their highest-priority misconception. */
const PRIORITY = ['FR-01', 'FR-02', 'FR-03', 'FR-04', 'FR-06', 'FR-05']

const groupInfo: Record<string, { name: string; focus: string; activity: string }> = {
  'FR-01': {
    name: 'Roti sharers',
    focus: 'More equal parts means smaller parts (FR-01).',
    activity:
      'Fold paper rotis into 2, 3, 4 and 6 parts; line up one piece of each and order them.',
  },
  'FR-02': {
    name: 'Same-size pieces',
    focus: 'Only add pieces of the same size (FR-02).',
    activity:
      'Test "add across" on 1/2 + 1/2, then use fraction strips to rename halves and thirds as sixths.',
  },
  'FR-03': {
    name: 'Fair share',
    focus: 'Fractions need equal parts (FR-03).',
    activity:
      'Sort shape cards into "shows 1/3" and "does not", then redraw the unfair ones fairly.',
  },
  'FR-04': {
    name: 'Cut again',
    focus: 'Equivalent fractions multiply, not add (FR-04).',
    activity:
      'Shade 2/3 of a strip, cut every piece in half, count again. Repeat with thirds of each piece.',
  },
  'FR-06': {
    name: 'Plates of fractions',
    focus: 'n × a/b means n lots of a/b (FR-06).',
    activity: 'Lay out three plates each holding 2/5 of a roti and count the fifths.',
  },
  'FR-05': {
    name: 'Missing piece',
    focus: 'Compare the size of the gap, not the count (FR-05).',
    activity: 'Line up strips for 3/4 and 5/6 and compare the missing piece of each.',
  },
}

function buildGroups(): StudentGroup[] {
  const test = diagnostics.find((t) => t.id === 't-7a-fractions')
  if (!test) throw new Error('7A fractions test missing')
  const assigned = new Map<string, string>()
  for (const id of PRIORITY) {
    for (const m of test.matches.filter((x) => x.misconceptionId === id)) {
      if (!assigned.has(m.studentId)) assigned.set(m.studentId, id)
    }
  }
  const groups: StudentGroup[] = PRIORITY.map((id) => ({
    id: `g-${id.toLowerCase()}`,
    misconceptionId: id,
    studentIds: [...assigned].filter(([, m]) => m === id).map(([s]) => s),
    ...groupInfo[id],
  }))
  const allIds = [...new Set(test.answers.map((a) => a.studentId))]
  groups.push({
    id: 'g-secure',
    name: 'Secure: stretch group',
    misconceptionId: null,
    studentIds: allIds.filter((s) => !assigned.has(s)),
    focus: 'No misconception detected. Extend to mixed numbers and problem solving.',
    activity:
      'Fraction puzzles: make 1 using three different unit fractions; then write their own "trap" question for another group.',
  })
  return groups.filter((g) => g.studentIds.length > 0)
}

const worksheets: Worksheet[] = [
  {
    id: 'ws-fr-01',
    groupId: 'g-fr-01',
    title: 'Which piece is bigger?',
    instructions: 'Draw two rotis the same size for each question before you answer.',
    items: [
      { prompt: 'Which is bigger, 1/2 or 1/4?', answer: '1/2' },
      { prompt: 'Which is bigger, 1/6 or 1/5?', answer: '1/5' },
      { prompt: 'Order smallest first: 1/3, 1/10, 1/2', answer: '1/10, 1/3, 1/2' },
      {
        prompt: '8 friends share a roti; 4 friends share another. Who gets more each?',
        answer: 'The 4 friends',
      },
      {
        prompt: 'Rafi says 1/9 > 1/7 because 9 > 7. Is he right? Why?',
        answer: 'No: 9 equal parts are smaller than 7 equal parts.',
      },
    ],
    stretch: {
      prompt: 'Which is bigger, 2/5 or 2/7? Explain without calculating.',
      answer: '2/5: two fifths are bigger than two sevenths.',
    },
  },
  {
    id: 'ws-fr-02',
    groupId: 'g-fr-02',
    title: 'Same-size pieces',
    instructions: 'Before adding, check: are the pieces the same size?',
    items: [
      { prompt: '1/2 + 1/2 = ?', answer: '1' },
      { prompt: '1/4 + 2/4 = ?', answer: '3/4' },
      { prompt: '1/2 + 1/4 = ?', answer: '3/4' },
      { prompt: '1/3 + 1/6 = ?', answer: '1/2' },
      {
        prompt: 'Tomal says 1/3 + 1/3 = 2/6. Find his mistake.',
        answer: 'Added the denominators; correct answer 2/3.',
      },
    ],
    stretch: { prompt: '1/2 + 1/3 + 1/6 = ?', answer: '1' },
  },
  {
    id: 'ws-fr-03',
    groupId: 'g-fr-03',
    title: 'Fair shares only',
    instructions: 'Tick only the shapes where the parts are equal.',
    items: [
      { prompt: 'A square cut into 4 equal strips, 1 shaded. What fraction?', answer: '1/4' },
      { prompt: 'A circle cut into 3 unequal slices, 1 shaded. Is it 1/3?', answer: 'No' },
      {
        prompt: 'Draw a rectangle showing 1/3 fairly.',
        answer: 'Any rectangle in 3 equal parts, 1 shaded.',
      },
      {
        prompt: 'A cake is cut into 5 pieces; Mitu gets the smallest. Did she get 1/5?',
        answer: 'Only if all 5 pieces are equal.',
      },
    ],
    stretch: {
      prompt:
        'A square is cut into 2 halves, and one half is cut into 2 again. What fraction is the smallest piece?',
      answer: '1/4',
    },
  },
  {
    id: 'ws-fr-04',
    groupId: 'g-fr-04',
    title: 'Cut every piece again',
    instructions: 'Use a strip. When the bottom number is multiplied, cut every piece.',
    items: [
      { prompt: '1/2 = ?/4', answer: '2' },
      { prompt: '2/3 = ?/6', answer: '4' },
      { prompt: '3/4 = ?/8', answer: '6' },
      {
        prompt: 'Is 1/2 equal to 2/3? Explain with a drawing.',
        answer: 'No: 1/2 is less than 2/3.',
      },
    ],
    stretch: { prompt: '2/5 = 6/?', answer: '15' },
  },
  {
    id: 'ws-fr-06',
    groupId: 'g-fr-06',
    title: 'Plates of fractions',
    instructions: 'Draw the plates and count the pieces.',
    items: [
      { prompt: '2 × 1/4 = ?', answer: '2/4 = 1/2' },
      { prompt: '3 × 1/5 = ?', answer: '3/5' },
      { prompt: '3 × 2/5 = ?', answer: '6/5 = 1 1/5' },
      { prompt: 'Is 4 × 1/3 more or less than 1?', answer: 'More (4/3)' },
    ],
    stretch: { prompt: 'Find n: n × 2/9 = 8/9', answer: '4' },
  },
  {
    id: 'ws-fr-05',
    groupId: 'g-fr-05',
    title: 'How big is the missing piece?',
    instructions: 'For each pair, draw both strips and shade the missing piece.',
    items: [
      { prompt: 'Which is bigger, 3/4 or 5/6?', answer: '5/6' },
      { prompt: 'Which is bigger, 1/2 or 2/3?', answer: '2/3' },
      { prompt: 'Which is closer to 1, 7/8 or 9/10?', answer: '9/10' },
    ],
    stretch: { prompt: 'Order smallest first: 4/5, 2/3, 6/7', answer: '2/3, 4/5, 6/7' },
  },
  {
    id: 'ws-secure',
    groupId: 'g-secure',
    title: 'Fraction puzzles',
    instructions: 'Work in pairs. Show your thinking.',
    items: [
      { prompt: 'Find three different unit fractions that add to 1.', answer: '1/2 + 1/3 + 1/6' },
      { prompt: 'Write 7/4 as a mixed number.', answer: '1 3/4' },
      { prompt: 'Rina ate 1/3 of a roti, Tomal ate 1/4. How much is left?', answer: '5/12' },
      {
        prompt: 'Write a "trap" question that someone with FR-01 would get wrong, and its answer.',
        answer: 'Any unit-fraction comparison, e.g. 1/7 vs 1/5 (answer 1/5).',
      },
    ],
    stretch: {
      prompt: 'Which is bigger, 13/27 or 1/2? Explain without a calculator.',
      answer: '1/2: 13/27 is less than 13.5/27.',
    },
  },
]

export const reteachPacks: ReteachPack[] = [
  {
    id: 'rp-7a-fractions',
    testId: 't-7a-fractions',
    title: '7A Fractions: reteach pack',
    createdAt: '2026-11-29',
    groups: buildGroups(),
    lessonPlan: [
      {
        startMin: 0,
        durationMin: 5,
        title: 'Hook: the unfair roti',
        description:
          'Hold up two identical paper rotis, one cut in 2, one in 3. Ask the class which piece they want. Take a hand vote.',
        teacherSays: 'তোমরা কোন টুকরোটা নিতে চাও? কেন? (Which piece do you want? Why?)',
        materials: ['2 paper rotis', 'Scissors'],
      },
      {
        startMin: 5,
        durationMin: 7,
        title: 'Whole class: compare and add',
        description:
          'Side-by-side comparison of 1/2 and 1/3. Then ask Rafi-style: "1/2 + 1/2 by adding across?" and let the class find the contradiction.',
        teacherSays: 'অর্ধেক আর অর্ধেক মিলে কি অর্ধেক হয়? (Does half plus half make half?)',
      },
      {
        startMin: 12,
        durationMin: 15,
        title: 'Group work',
        description:
          'Each group gets its own activity and worksheet. Spend most of your time with the Roti sharers and Same-size pieces groups.',
        groupIds: ['g-fr-01', 'g-fr-02', 'g-fr-03', 'g-fr-04', 'g-fr-06', 'g-fr-05', 'g-secure'],
        materials: ['Fraction strips', 'Shape cards', 'Worksheets'],
      },
      {
        startMin: 27,
        durationMin: 6,
        title: 'Share back',
        description:
          'One student from each misconception group explains their discovery to the class using their model.',
        teacherSays:
          'তোমার দলে কী আবিষ্কার করলে, সবাইকে দেখাও। (Show everyone what your group discovered.)',
      },
      {
        startMin: 33,
        durationMin: 5,
        title: 'Exit check',
        description:
          'Finger vote on 1/6 vs 1/8, then everyone writes 1/4 + 1/2 on a slip. Collect the slips: they preview the re-check.',
        materials: ['Exit slips'],
      },
      {
        startMin: 38,
        durationMin: 2,
        title: 'Wrap up',
        description:
          'Name the two big ideas: more parts means smaller parts; only add same-size pieces.',
      },
    ],
    worksheets,
  },
]
