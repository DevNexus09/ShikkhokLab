import type { Lang } from '@/types/ui'

interface Notice {
  title: string
  draft: string
  sections: { heading: string; points: string[] }[]
}

/** Says what the code does. Change both languages, and docs/pilot/, when what we keep changes. */
export const NOTICE: Record<Lang, Notice> = {
  en: {
    title: 'Privacy notice',
    draft: 'Draft: a lawyer is still to check this text. Nothing here replaces the signed consent.',
    sections: [
      {
        heading: 'What we keep about students',
        points: [
          'Name, roll number and class, typed in by the school after the head teacher has signed.',
          'Photos of answer sheets, for 1, 7 or 30 days as the school chooses. Then they are deleted.',
          'The answers, and which misconceptions they point to.',
        ],
      },
      {
        heading: 'What we keep about teachers',
        points: [
          'Name, phone number, email if given, and the school.',
          'The text of practice lessons and their marks. We never keep the sound of a voice.',
        ],
      },
      {
        heading: 'Who sees it',
        points: [
          "Only a class's own teacher sees results with student names. Opening them is recorded.",
          'Head teachers see totals for classes, never a student name.',
          'A mentor sees only the lessons that a teacher shares, or all of them if the teacher turns that on.',
          'Our own staff can see schools and users, and a screenshot that somebody sends us.',
        ],
      },
      {
        heading: 'Who else receives something',
        points: [
          "Anthropic (Claude): pictures of single answer boxes, the text of practice lessons, and questions to Sathi. Never a whole answer sheet or a roll number, and we take students' full names out of questions.",
          "Google: the teacher's voice, to turn it into text, and the AI students' lines, to speak them.",
          'The companies that run our servers, storage, SMS and email. We sell nothing and show no adverts.',
        ],
      },
      {
        heading: 'Optional: quality checks',
        points: [
          'Only if the school agrees separately: single answer boxes that a teacher corrected are kept for up to a year, without name, roll number or class, to check how well the app reads.',
          'The school can withdraw in Settings. Every picture is then deleted at once.',
        ],
      },
      {
        heading: 'Your rights',
        points: [
          "Parents can ask the school not to photograph their child's answer sheet.",
          'Teachers can download their data in Settings.',
          'A school can stop. Its data is erased 30 days later, and is gone from backups at most 30 days after that.',
          "Questions: ask your school's admin, or use Send feedback in the app.",
        ],
      },
    ],
  },
  bn: {
    title: 'গোপনীয়তার বিবরণ',
    draft: 'খসড়া: একজন আইনজীবী এখনও লেখাটি দেখেননি। এটি স্বাক্ষরিত সম্মতিপত্রের বিকল্প নয়।',
    sections: [
      {
        heading: 'শিক্ষার্থীদের যা আমরা রাখি',
        points: [
          'নাম, রোল নম্বর ও শ্রেণি। প্রধান শিক্ষক স্বাক্ষর করার পর বিদ্যালয় এগুলো দেয়।',
          'উত্তরপত্রের ছবি, বিদ্যালয়ের পছন্দমতো ১, ৭ বা ৩০ দিন। তারপর মুছে ফেলা হয়।',
          'উত্তর, এবং তা থেকে কোন ভুল ধারণা বোঝা যায়।',
        ],
      },
      {
        heading: 'শিক্ষকদের যা আমরা রাখি',
        points: [
          'নাম, ফোন নম্বর, দিলে ইমেইল, এবং বিদ্যালয়।',
          'অনুশীলন পাঠের লেখা ও নম্বর। কণ্ঠের শব্দ আমরা কখনও রাখি না।',
        ],
      },
      {
        heading: 'কে দেখতে পারেন',
        points: [
          'নামসহ ফলাফল শুধু ঐ শ্রেণির শিক্ষক দেখেন। কে কখন দেখলেন তা লেখা থাকে।',
          'প্রধান শিক্ষক শ্রেণির মোট হিসাব দেখেন, কোনো শিক্ষার্থীর নাম নয়।',
          'শিক্ষক যে পাঠ পাঠান মেন্টর শুধু তা দেখেন, অথবা শিক্ষক চালু করলে সব পাঠ।',
          'আমাদের কর্মীরা বিদ্যালয় ও ব্যবহারকারীর তালিকা এবং কেউ স্ক্রিনশট পাঠালে তা দেখতে পারেন।',
        ],
      },
      {
        heading: 'আর কার কাছে কী যায়',
        points: [
          'Anthropic (Claude): শুধু উত্তরের ঘরের ছবি, অনুশীলন পাঠের লেখা ও সাথীকে করা প্রশ্ন। পুরো উত্তরপত্র বা রোল নম্বর কখনও নয়, আর প্রশ্ন থেকে শিক্ষার্থীর পুরো নাম আমরা সরিয়ে দিই।',
          'Google: শিক্ষকের কণ্ঠ লেখায় বদলাতে, এবং এআই শিক্ষার্থীদের কথা শোনাতে।',
          'যেসব প্রতিষ্ঠান আমাদের সার্ভার, ফাইল, এসএমএস ও ইমেইল চালায়। আমরা তথ্য বিক্রি করি না, বিজ্ঞাপনও দেখাই না।',
        ],
      },
      {
        heading: 'ঐচ্ছিক: মান যাচাই',
        points: [
          'বিদ্যালয় আলাদাভাবে রাজি হলেই কেবল: শিক্ষক যে উত্তর ঠিক করে দেন তার ঘরের ছবি সর্বোচ্চ এক বছর রাখা হয়, নাম, রোল বা শ্রেণি ছাড়া।',
          'বিদ্যালয় সেটিংস থেকে সম্মতি ফিরিয়ে নিতে পারে। তখনই সব ছবি মুছে যায়।',
        ],
      },
      {
        heading: 'আপনার অধিকার',
        points: [
          'অভিভাবক চাইলে সন্তানের উত্তরপত্রের ছবি তোলা হবে না।',
          'শিক্ষক সেটিংস থেকে নিজের তথ্য নামিয়ে নিতে পারেন।',
          'বিদ্যালয় যেকোনো সময় বন্ধ করতে পারে। ৩০ দিন পর তথ্য মুছে যায়, আর ব্যাকআপ থেকে তার সর্বোচ্চ ৩০ দিনের মধ্যে।',
          'প্রশ্ন থাকলে বিদ্যালয়ের অ্যাডমিনকে বলুন, অথবা অ্যাপে মতামত পাঠান।',
        ],
      },
    ],
  },
}
