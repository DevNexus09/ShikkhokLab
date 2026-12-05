import type { LessonPlanStep, ReteachPack, ReteachText, StudentGroup, Worksheet } from '@/types'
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

function buildGroups(testId: string): StudentGroup[] {
  const test = diagnostics.find((t) => t.id === testId)
  if (!test) throw new Error(`Test ${testId} missing`)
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
    name: 'Secure (already right)',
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
      {
        prompt:
          'A square is cut into 2 halves, and one half is cut into 2 again. What fraction is the smallest piece?',
        answer: '1/4',
      },
    ],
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
      { prompt: '2/5 = 6/?', answer: '15' },
    ],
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
      { prompt: 'Find n: n × 2/9 = 8/9', answer: '4' },
    ],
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
      { prompt: 'Which is bigger, 2/3 or 3/4? Shade both gaps.', answer: '3/4' },
      { prompt: 'Order smallest first: 4/5, 2/3, 6/7', answer: '2/3, 4/5, 6/7' },
    ],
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
      { prompt: 'Which is bigger, 5/8 or 3/5?', answer: '5/8' },
      {
        prompt: 'Write a "trap" question that someone with FR-01 would get wrong, and its answer.',
        answer: 'Any unit-fraction comparison, e.g. 1/7 vs 1/5 (answer 1/5).',
      },
    ],
    stretch: {
      prompt: 'Which is bigger, 13/27 or 1/2? Explain without a calculator.',
      answer: '1/2: half of 27 is 13.5, and 13 is less than 13.5.',
    },
  },
]

const groups7A = buildGroups('t-7a-fractions')
const groups7B = buildGroups('t-7b-fractions')

function lessonPlan(
  groups: StudentGroup[],
  activity: (g: StudentGroup) => string,
): LessonPlanStep[] {
  return [
    {
      id: 'warm-up',
      startMin: 0,
      endMin: 5,
      title: 'Warm-up: the unfair roti',
      move: 'Start from a real choice the class cares about.',
      description:
        'Hold up two identical paper rotis, one cut in 2, one in 3. Ask which piece they want and take a hand vote.',
      teacherSays: 'তোমরা কোন টুকরোটা নিতে চাও? কেন? (Which piece do you want? Why?)',
      tasks: [{ groupId: null, task: 'Vote for a piece and give one reason.' }],
      materials: ['2 paper rotis', 'Scissors'],
    },
    {
      id: 'group-work',
      startMin: 5,
      endMin: 20,
      title: 'Group work',
      move: 'Each group meets its own misconception with a concrete model.',
      description:
        'Each group gets its own activity and worksheet. Spend most of your time with the Roti sharers and Same-size pieces.',
      tasks: groups.map((g) => ({ groupId: g.id, task: activity(g) })),
      materials: ['Fraction strips', 'Shape cards', 'Paper rotis', 'Worksheets'],
    },
    {
      id: 'counter-example',
      startMin: 20,
      endMin: 30,
      title: 'Whole-class counter-example',
      move: 'Let the wrong rule break itself on an example everyone can check.',
      description:
        'Write "1/2 + 1/2 = 2/4" on the board. Ask whether half plus half can be a half. Groups use their models to argue.',
      teacherSays: 'অর্ধেক আর অর্ধেক মিলে কি অর্ধেক হয়? (Does half plus half make half?)',
      tasks: [
        { groupId: null, task: 'Decide: true or false? Hold up a card.' },
        { groupId: 'g-fr-01', task: 'Show two folded rotis: 1/4 is smaller than 1/2.' },
        { groupId: 'g-fr-02', task: 'Lay two half strips end to end: they make a whole.' },
        { groupId: 'g-secure', task: 'Ask the class their own "trap" questions.' },
      ],
      materials: ['Board', 'True/false cards'],
    },
    {
      id: 'exit-check',
      startMin: 30,
      endMin: 37,
      title: 'Exit check',
      move: 'Check every student, not just the hands that go up.',
      description:
        'Finger vote on 1/6 vs 1/8, then everyone writes 1/4 + 1/2 on a slip. The slips preview the re-check.',
      tasks: [
        { groupId: null, task: 'Finger vote, then answer the slip alone.' },
        { groupId: 'g-secure', task: 'Add the stretch question on the back of the slip.' },
      ],
      materials: ['Exit slips'],
    },
    {
      id: 'wrap-up',
      startMin: 37,
      endMin: 40,
      title: 'Wrap-up',
      move: 'Name the big ideas out loud.',
      description: 'More parts means smaller parts; only add same-size pieces.',
      tasks: [{ groupId: null, task: 'Say the two big ideas together.' }],
      materials: [],
    },
  ]
}

export const reteachPacks: ReteachPack[] = [
  {
    id: 'rp-7a-fractions',
    testId: 't-7a-fractions',
    title: '7A Fractions',
    createdAt: '2026-11-29',
    groups: groups7A,
    lessonPlan: lessonPlan(groups7A, (g) => g.activity),
    worksheets,
  },
  // Created from Shikkhok Sathi in the demo.
  {
    id: 'rp-7b-fractions',
    testId: 't-7b-fractions',
    title: '7B Fractions',
    createdAt: '2026-12-05',
    groups: groups7B,
    lessonPlan: lessonPlan(groups7B, (g) => g.activity),
    worksheets,
  },
]

const groupBn: ReteachText['groups'] = {
  'g-fr-01': {
    focus: 'যত বেশি সমান ভাগ, প্রতিটি ভাগ তত ছোট।',
    activity: 'কাগজের রুটি ২, ৩, ৪ ও ৬ ভাগে ভাঁজ করো। প্রতিটি থেকে একটি টুকরো পাশাপাশি রেখে সাজাও।',
  },
  'g-fr-02': {
    focus: 'শুধু একই মাপের টুকরো যোগ করা যায়।',
    activity:
      '১/২ + ১/২ এ "উপরে-নিচে যোগ" করে দেখো। তারপর ভগ্নাংশ-ফিতা দিয়ে অর্ধেক ও তৃতীয়াংশকে ষষ্ঠাংশে বদলাও।',
  },
  'g-fr-03': {
    focus: 'ভগ্নাংশে সব ভাগ সমান হতে হয়।',
    activity:
      'আকৃতির কার্ড "১/৩ দেখায়" আর "দেখায় না" এই দুই ভাগে রাখো। অসমান ভাগগুলো আবার সমান করে আঁকো।',
  },
  'g-fr-04': {
    focus: 'সমতুল ভগ্নাংশে গুণ করতে হয়, যোগ নয়।',
    activity: 'ফিতার ২/৩ রং করো। প্রতিটি টুকরো অর্ধেক করে কাটো, আবার গোনো।',
  },
  'g-fr-06': {
    focus: 'n × a/b মানে a/b এর n টি ভাগ।',
    activity: 'তিনটি থালায় রুটির ২/৫ করে রাখো। মোট কয়টি পঞ্চমাংশ হলো গোনো।',
  },
  'g-fr-05': {
    focus: 'কতটুকু বাকি আছে সেই ফাঁকের মাপ তুলনা করো।',
    activity: '৩/৪ আর ৫/৬ এর ফিতা পাশাপাশি রাখো। কোনটির বাকি অংশ ছোট দেখো।',
  },
  'g-secure': {
    focus: 'কোনো ভুল ধারণা নেই। মিশ্র ভগ্নাংশ আর সমস্যা সমাধানে এগোও।',
    activity: 'তিনটি আলাদা একক ভগ্নাংশ দিয়ে ১ বানাও। তারপর অন্য দলের জন্য একটি "ফাঁদ" প্রশ্ন লেখো।',
  },
}

const stepsBn: Record<
  string,
  Pick<LessonPlanStep, 'title' | 'move' | 'description'> & { tasks?: string[] }
> = {
  'warm-up': {
    title: 'শুরু: অন্যায্য রুটি',
    move: 'ক্লাসের পছন্দের একটি সত্যিকারের প্রশ্ন দিয়ে শুরু করো।',
    description:
      'একই মাপের দুটি কাগজের রুটি দেখাও, একটি ২ ভাগে, একটি ৩ ভাগে কাটা। কে কোন টুকরো চায়, হাত তুলে ভোট নাও।',
    tasks: ['একটি টুকরো বেছে নাও আর একটি কারণ বলো।'],
  },
  'group-work': {
    title: 'দলের কাজ',
    move: 'প্রতিটি দল নিজের ভুল ধারণা হাতে-কলমে পরীক্ষা করবে।',
    description:
      'প্রতিটি দল নিজের কাজ আর কাজের পাতা পাবে। রুটি ভাগ আর একই মাপের টুকরো দলের সাথে বেশি সময় দাও।',
  },
  'counter-example': {
    title: 'পুরো ক্লাস: উল্টো উদাহরণ',
    move: 'ভুল নিয়মটা এমন উদাহরণে ভাঙুক যা সবাই যাচাই করতে পারে।',
    description:
      'বোর্ডে লেখো "১/২ + ১/২ = ২/৪"। অর্ধেক আর অর্ধেক কি অর্ধেক হয়? দলগুলো নিজেদের মডেল দিয়ে যুক্তি দেখাক।',
    tasks: [
      'ঠিক না ভুল? কার্ড তুলে দেখাও।',
      'ভাঁজ করা দুটি রুটি দেখাও: ১/৪ হলো ১/২ এর চেয়ে ছোট।',
      'দুটি অর্ধেক ফিতা পাশাপাশি রাখো: মিলে একটি পুরো হয়।',
      'নিজেদের "ফাঁদ" প্রশ্ন ক্লাসকে জিজ্ঞেস করো।',
    ],
  },
  'exit-check': {
    title: 'শেষ যাচাই',
    move: 'শুধু হাত তোলা কয়েকজন নয়, প্রত্যেককে যাচাই করো।',
    description:
      '১/৬ আর ১/৮ নিয়ে আঙুল-ভোট নাও। তারপর সবাই চিরকুটে ১/৪ + ১/২ লিখবে। চিরকুটগুলো পুনঃযাচাইয়ের আগাম ছবি দেয়।',
    tasks: ['আঙুল-ভোট দাও, তারপর একা চিরকুটের উত্তর লেখো।', 'চিরকুটের পেছনে বাড়তি প্রশ্নটি করো।'],
  },
  'wrap-up': {
    title: 'শেষ কথা',
    move: 'বড় ধারণা দুটো জোরে বলো।',
    description: 'যত বেশি ভাগ, তত ছোট ভাগ; শুধু একই মাপের টুকরো যোগ হয়।',
    tasks: ['দুটো বড় ধারণা সবাই মিলে বলো।'],
  },
}

const worksheetsBn: ReteachText['worksheets'] = {
  'ws-fr-01': { title: 'কোন টুকরো বড়?', instructions: 'উত্তর দেওয়ার আগে একই মাপের দুটি রুটি আঁকো।' },
  'ws-fr-02': { title: 'একই মাপের টুকরো', instructions: 'যোগ করার আগে দেখো: টুকরোগুলো কি একই মাপের?' },
  'ws-fr-03': {
    title: 'শুধু সমান ভাগ',
    instructions: 'যেসব আকৃতিতে ভাগগুলো সমান, শুধু সেগুলোতে টিক দাও।',
  },
  'ws-fr-04': {
    title: 'প্রতিটি টুকরো আবার কাটো',
    instructions: 'ফিতা ব্যবহার করো। নিচের সংখ্যা গুণ হলে প্রতিটি টুকরো কাটো।',
  },
  'ws-fr-06': { title: 'থালায় ভগ্নাংশ', instructions: 'থালাগুলো আঁকো আর টুকরো গোনো।' },
  'ws-fr-05': {
    title: 'বাকি টুকরো কত বড়?',
    instructions: 'প্রতিটি জোড়ার জন্য দুটি ফিতা আঁকো আর বাকি অংশ রং করো।',
  },
  'ws-secure': { title: 'ভগ্নাংশের ধাঁধা', instructions: 'জোড়ায় কাজ করো। কীভাবে ভাবলে তা দেখাও।' },
}

/** Pre-written "simple Bangla" rewrite that Sathi swaps in. */
export const reteachBangla: Record<string, ReteachText> = {
  't-7a-fractions': {
    groups: groupBn,
    worksheets: worksheetsBn,
    lessonPlan: lessonPlan(groups7A, (g) => groupBn[g.id]?.activity ?? g.activity).map((step) => {
      const bn = stepsBn[step.id]
      return {
        ...step,
        ...bn,
        tasks: step.tasks.map((t, i) => ({ ...t, task: bn.tasks?.[i] ?? t.task })),
      }
    }),
  },
}
