import type { SimScript } from '@/types'

/** Scripted lines for the live classroom simulator. Lesson: is 1/2 or 1/3 bigger? */
export const simScript: SimScript = {
  lines: {
    rafi: {
      holds: [
        {
          bn: 'আরে স্যার, সহজ! ৩ তো ২-এর চেয়ে বড়, তাই ১/৩ বড়!',
          en: 'Oh Sir, easy! 3 is bigger than 2, so 1/3 is bigger!',
        },
        {
          bn: 'স্যার, যোগ করলেই হয়: ১ যোগ ১ = ২, ২ যোগ ৩ = ৫। দুই-পঞ্চমাংশ!',
          en: 'Sir, just add them: 1 plus 1 is 2, 2 plus 3 is 5. Two-fifths!',
        },
      ],
      wavering: [
        {
          bn: 'হুম... রুটিটা তো ছোট ছোট টুকরো হয়ে গেল, তাই না?',
          en: 'Hmm... the roti got cut into smaller pieces, didn’t it?',
        },
      ],
      breakthrough: [
        {
          bn: 'হা হা, ধরা খেয়ে গেলাম! ২ জনে ভাগ করলে টুকরো বড়!',
          en: 'Ha ha, you caught me! Sharing between 2 gives bigger pieces!',
        },
      ],
      correct: [
        {
          bn: '১/২ বড়, স্যার! এবার আর ভুল করব না।',
          en: '1/2 is bigger, Sir! I won’t get it wrong this time.',
        },
      ],
      joke: [
        {
          bn: 'স্যার, রুটির কথা বললে তো খিদে লেগে যায়!',
          en: 'Sir, talking about roti makes me hungry!',
        },
        {
          bn: 'স্যার, আমি তিন ভাগের সবগুলো টুকরোই নিয়ে নেব!',
          en: 'Sir, I’ll just take all three pieces!',
        },
      ],
    },
    mitu: {
      holds: [
        {
          bn: 'জি... আমার মনে হয় ভাগগুলো সমান না।',
          en: 'Yes... I think the parts are not equal.',
        },
        { bn: 'আমি ঠিক জানি না, স্যার।', en: 'I’m not really sure, Sir.' },
      ],
      wavering: [
        {
          bn: 'তাহলে ছোট টুকরোটা আসলে এক-তৃতীয়াংশ না, তাই না?',
          en: 'So the small piece isn’t really one-third, is it?',
        },
      ],
      breakthrough: [
        {
          bn: 'জি স্যার... টুকরোগুলো সমান হলে তবেই এক-তৃতীয়াংশ বলা যায়।',
          en: 'Yes Sir... only when the pieces are equal can we call it one-third.',
        },
      ],
      correct: [{ bn: '১/২ বড়, স্যার।', en: '1/2 is bigger, Sir.' }],
    },
    sabbir: {
      holds: [
        {
          bn: '৩ বড় সংখ্যা, স্যার। তাই ১/৩ বড়। আমি নিশ্চিত।',
          en: '3 is the bigger number, Sir. So 1/3 is bigger. I’m sure.',
        },
        {
          bn: 'আমি আবার বলছি, ৩ বড়, তাই ১/৩ বড়।',
          en: 'I’ll say it again: 3 is bigger, so 1/3 is bigger.',
        },
      ],
      stubborn: [
        {
          bn: 'আপনি বলছেন, কিন্তু কেন? আমি তো দেখতে পাচ্ছি না।',
          en: 'You’re saying so, but why? I can’t see it.',
        },
      ],
      wavering: [
        {
          bn: 'হুম... তিন ভাগের টুকরোগুলো ছোট দেখাচ্ছে। কিন্তু ৩ তো বড় সংখ্যা...',
          en: 'Hmm... the pieces in three do look smaller. But 3 is the bigger number...',
        },
      ],
      breakthrough: [
        {
          bn: 'ওহ! ১/২ আসলে বড়! তিনজনে ভাগ করলে টুকরো ছোট হয়!',
          en: 'Oh! 1/2 is actually bigger! When three share, the pieces get smaller!',
        },
      ],
      correct: [
        {
          bn: 'নিচের সংখ্যা বড় মানে টুকরো ছোট। তাই ১/২ বড়, ১/৩ ছোট।',
          en: 'A bigger bottom number means smaller pieces. So 1/2 is bigger than 1/3.',
        },
      ],
    },
    nusrat: {
      holds: [
        {
          bn: '৩/৪ আর ৫/৬ দুটোতেই একটা টুকরো কম, তাই সমান না?',
          en: '3/4 and 5/6 are both one piece short, so aren’t they equal?',
        },
      ],
      why: [
        { bn: 'কেন, স্যার?', en: 'Why, Sir?' },
        {
          bn: 'স্যার, নিয়মটা বুঝলাম, কিন্তু কেন এমন হয়?',
          en: 'Sir, I understand the rule, but why does it work?',
        },
        {
          bn: 'কিন্তু টুকরো ছোট হলে ভগ্নাংশ ছোট হবে কেন?',
          en: 'But why does the fraction get smaller when the pieces do?',
        },
      ],
      wavering: [
        { bn: 'তাহলে টুকরোর মাপও দেখতে হবে?', en: 'So we have to look at the piece size too?' },
      ],
      breakthrough: [
        {
          bn: 'তাহলে আগে টুকরোগুলো একই মাপের করতে হবে, ঠিক? এখন বুঝলাম!',
          en: 'So first we need the pieces to be the same size, right? Now I get it!',
        },
      ],
      correct: [
        {
          bn: '১/২ বড়, কারণ ২ ভাগের প্রতিটা টুকরো বড়।',
          en: '1/2 is bigger, because each piece of 2 parts is bigger.',
        },
      ],
    },
    tanvir: {
      guess: [
        { bn: 'উম... ১/৩? না না, ১/২! না...', en: 'Um... 1/3? No no, 1/2! No...' },
        { bn: '৩ বড়, তাই ১/৩ মনে হয়...', en: '3 is bigger, so 1/3 I think...' },
      ],
      repeat: [
        { bn: 'সরি স্যার, প্রশ্নটা আবার বলবেন?', en: 'Sorry Sir, could you say the question again?' },
      ],
      wavering: [
        {
          bn: 'ক্রিকেটে ৬ বলের ৩ বল হলে অর্ধেক ওভার... তাহলে অর্ধেক বেশি?',
          en: 'In cricket, 3 of 6 balls is half an over... so half is more?',
        },
      ],
      breakthrough: [
        {
          bn: 'ওহ! অর্ধেক ওভার মানে ৩ বল, তৃতীয়াংশ মানে মাত্র ২ বল! ১/২ বড়!',
          en: 'Oh! Half an over is 3 balls, a third is only 2! 1/2 is bigger!',
        },
      ],
      correct: [{ bn: '১/২, স্যার। এবার নিশ্চিত।', en: '1/2, Sir. Sure this time.' }],
    },
  },
  moves: {
    'ask-mitu': {
      bn: 'মিতু, তুমি কী মনে করো? কোনটা বড়?',
      en: 'Mitu, what do you think? Which is bigger?',
    },
    model: {
      bn: 'দেখো, একই মাপের দুটো রুটি। একটা ২ ভাগ, আরেকটা ৩ ভাগ।',
      en: 'Look, two rotis of the same size. One cut into 2, the other into 3.',
    },
    counter: {
      bn: 'যদি একটা রুটি ৩ জনে ভাগ করে, আর একটা ২ জনে, কে বেশি পাবে?',
      en: 'If 3 people share one roti and 2 share another, who gets more?',
    },
    explain: {
      bn: '{name}, তুমি কীভাবে ভাবলে, বুঝিয়ে বলো।',
      en: '{name}, explain how you thought about it.',
    },
    check: {
      bn: 'সবাই খাতায় লেখো: ১/২ আর ১/৩, কোনটা বড়?',
      en: 'Everyone, write in your notebooks: 1/2 or 1/3, which is bigger?',
    },
  },
  spoken: [
    {
      bn: 'আজ আমরা দেখব, ১/২ আর ১/৩ এর মধ্যে কোনটা বড়?',
      en: 'Today we’ll see: which is bigger, 1/2 or 1/3?',
    },
    { bn: 'সাব্বির, তুমি কেন ১/৩ বললে?', en: 'Sabbir, why did you say 1/3?' },
    { bn: 'তানভীর, তুমি কী বলো?', en: 'Tanvir, what do you say?' },
    { bn: 'নুসরাত, ভালো প্রশ্ন। চলো ছবি এঁকে দেখি।', en: 'Nusrat, good question. Let’s draw it.' },
  ],
  autopilot: [
    {
      at: 1,
      bn: 'আজ আমরা দেখব, ১/২ আর ১/৩ এর মধ্যে কোনটা বড়?',
      en: 'Today we’ll see: which is bigger, 1/2 or 1/3?',
    },
    { at: 13, bn: 'সাব্বির, তুমি কী মনে করো?', en: 'Sabbir, what do you think?' },
    {
      at: 24,
      move: 'model',
      bn: 'দেখো, একই মাপের দুটো রুটি। একটা ২ ভাগ, আরেকটা ৩ ভাগ।',
      en: 'Look, two rotis of the same size. One cut into 2, the other into 3.',
    },
    {
      at: 37,
      move: 'ask-mitu',
      bn: 'মিতু, তুমি কী মনে করো? কোনটা বড়?',
      en: 'Mitu, what do you think? Which is bigger?',
    },
    {
      at: 49,
      move: 'counter',
      bn: 'যদি একটা রুটি ৩ জনে ভাগ করে, আর একটা ২ জনে, কে বেশি পাবে?',
      en: 'If 3 people share one roti and 2 share another, who gets more?',
    },
    {
      at: 62,
      move: 'explain',
      bn: 'সাব্বির, তুমি কীভাবে ভাবলে, বুঝিয়ে বলো।',
      en: 'Sabbir, explain how you thought about it.',
    },
    {
      at: 74,
      move: 'model',
      bn: 'মিতু, এবার রুটির টুকরোগুলো দেখো। সমান তো?',
      en: 'Mitu, look at the pieces now. Equal, aren’t they?',
    },
    {
      at: 84,
      move: 'check',
      bn: 'সবাই খাতায় লেখো: ১/২ আর ১/৩, কোনটা বড়?',
      en: 'Everyone, write in your notebooks: 1/2 or 1/3, which is bigger?',
    },
  ],
}
