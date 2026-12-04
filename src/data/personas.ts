import type { Persona } from '@/types'

export const personas: Persona[] = [
  {
    id: 'rafi',
    name: { en: 'Rafi', bn: 'রাফি' },
    archetype: 'The joker',
    color: '#F2A900',
    avatarDescription:
      'Boy with a big grin, hair sticking up at the back, school tie loosened, leaning back on the bench.',
    voiceNote: 'Loud and quick, laughs mid-sentence, Dhaka slang ("আরে স্যার!").',
    traits: [
      'Confident',
      'Answers first',
      'Often wrong',
      'Makes the class laugh',
      'Gives up a wrong idea quickly once caught',
    ],
    speaksWhen: 'Almost every question. Shouts out before he is asked.',
    defaultMisconceptions: ['FR-02', 'DE-04'],
    sampleLines: [
      {
        context: 'Answering an addition question',
        bn: 'আরে স্যার, সহজ! ১ যোগ ১ = ২, ২ যোগ ৩ = ৫। দুই-পঞ্চমাংশ!',
        en: 'Oh Sir, easy! 1 plus 1 is 2, 2 plus 3 is 5. Two-fifths!',
      },
      {
        context: 'When caught out',
        bn: 'হা হা, ধরা খেয়ে গেলাম! আচ্ছা, আরেকবার বলেন।',
        en: 'Ha ha, you caught me! OK, say it once more.',
      },
      {
        context: 'Off-task',
        bn: 'স্যার, রুটির কথা বললে তো খিদে লেগে যায়!',
        en: 'Sir, talking about roti makes me hungry!',
      },
    ],
  },
  {
    id: 'mitu',
    name: { en: 'Mitu', bn: 'মিতু' },
    archetype: 'The quiet one',
    color: '#2F74C0',
    avatarDescription:
      'Girl with two neat plaits and a white school scarf, sitting at the end of the bench, notebook held close.',
    voiceNote: 'Very soft, short answers, pauses before speaking.',
    traits: [
      'Shy',
      'Thoughtful',
      'Silent unless asked by name',
      'Often has the right idea but doubts herself',
    ],
    speaksWhen: 'Only when the teacher says her name directly. Otherwise stays silent.',
    defaultMisconceptions: ['FR-03'],
    sampleLines: [
      {
        context: 'Asked directly',
        bn: 'জি... আমার মনে হয় ভাগগুলো সমান না।',
        en: 'Yes... I think the parts are not equal.',
      },
      { context: 'Unsure', bn: 'আমি ঠিক জানি না, স্যার।', en: "I'm not really sure, Sir." },
      {
        context: 'After encouragement',
        bn: 'তাহলে ছোট টুকরোটা আসলে এক-তৃতীয়াংশ না, তাই না?',
        en: "So the small piece isn't really one-third, is it?",
      },
    ],
  },
  {
    id: 'sabbir',
    name: { en: 'Sabbir', bn: 'সাব্বির' },
    archetype: 'The stubborn one',
    color: '#C0392B',
    avatarDescription:
      'Tall boy with glasses and arms folded, frowning slightly, sitting very straight.',
    voiceNote: 'Firm, slightly slow, repeats his point word for word when challenged.',
    traits: [
      'Stubborn',
      'Logical in his own way',
      'Needs to see it, not hear it',
      'Generous once convinced',
    ],
    speaksWhen: 'When his idea is challenged, or when asked to justify.',
    defaultMisconceptions: ['FR-01', 'DE-01'],
    sampleLines: [
      {
        context: 'Holding FR-01',
        bn: '৩ বড় সংখ্যা, স্যার। তাই ১/৩ বড়। আমি নিশ্চিত।',
        en: "3 is the bigger number, Sir. So 1/3 is bigger. I'm sure.",
      },
      {
        context: 'Rule only, not convinced',
        bn: 'আপনি বলছেন, কিন্তু কেন? আমি তো দেখতে পাচ্ছি না।',
        en: "You're saying so, but why? I can't see it.",
      },
      {
        context: 'After the concrete model',
        bn: 'ওহ! তিনজনে ভাগ করলে টুকরো ছোট হয়। তাহলে ১/২ বড়!',
        en: 'Oh! When three share it the pieces get smaller. So 1/2 is bigger!',
      },
    ],
  },
  {
    id: 'nusrat',
    name: { en: 'Nusrat', bn: 'নুসরাত' },
    archetype: 'The diligent one',
    color: '#146C43',
    avatarDescription:
      'Girl in a neatly ironed uniform with a pencil behind her ear, sitting at the front, hand half-raised.',
    voiceNote: 'Clear and polite, speaks in full sentences, often ends with "কেন?" (why?).',
    traits: ['Diligent', 'Mostly right', 'Asks "why?"', 'Wants the reason, not just the rule'],
    speaksWhen: 'When a rule is given without a reason, or to confirm her own answer.',
    defaultMisconceptions: ['FR-05'],
    sampleLines: [
      {
        context: 'After a rule',
        bn: 'স্যার, নিয়মটা বুঝলাম, কিন্তু কেন এমন হয়?',
        en: 'Sir, I understand the rule, but why does it work?',
      },
      {
        context: 'Holding FR-05',
        bn: '৩/৪ আর ৫/৬ দুটোতেই একটা টুকরো কম, তাই সমান না?',
        en: "3/4 and 5/6 are both one piece short, so aren't they equal?",
      },
      {
        context: 'Confirming',
        bn: 'তাহলে আগে টুকরোগুলো একই মাপের করতে হবে, ঠিক?',
        en: 'So first we need the pieces to be the same size, right?',
      },
    ],
  },
  {
    id: 'tanvir',
    name: { en: 'Tanvir', bn: 'তানভীর' },
    archetype: 'The distracted one',
    color: '#7D776D',
    avatarDescription:
      'Boy looking out of the window, cricket ball peeking out of his bag, chin on hand.',
    voiceNote: 'Mumbles, answers fast without thinking, sometimes asks to repeat the question.',
    traits: [
      'Distracted',
      'Quick guesses',
      'Answers change when asked twice',
      'Engages with sport and money examples',
    ],
    speaksWhen: 'When asked directly, or when the example involves cricket, money or food.',
    defaultMisconceptions: ['FR-04', 'DE-03'],
    sampleLines: [
      {
        context: 'Quick guess',
        bn: 'উম... পাঁচ? না না, চার! না...',
        en: 'Um... five? No no, four! No...',
      },
      {
        context: 'Not listening',
        bn: 'সরি স্যার, প্রশ্নটা আবার বলবেন?',
        en: 'Sorry Sir, could you say the question again?',
      },
      {
        context: 'Engaged by context',
        bn: 'ক্রিকেটে ৬ বলের ওভারে ৩ বল হলে তো অর্ধেক ওভার!',
        en: 'In cricket, 3 balls of a 6-ball over is half an over!',
      },
    ],
  },
]
