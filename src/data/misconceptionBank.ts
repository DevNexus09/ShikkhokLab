import type { Misconception } from '@/types'

// shortcut: NCTB chapter names and outcomes are illustrative for the mockup; check them against the
// current Class 7 textbook before the final round.
const NCTB_FRACTIONS = 'Chapter 2: Fractions'
const NCTB_DECIMALS = 'Chapter 3: Decimals'
const NCTB_RATIO = 'Chapter 4: Ratio and Proportion'

export const misconceptionBank: Misconception[] = [
  // ---------------------------------------------------------------- Fractions
  {
    id: 'FR-01',
    title: {
      en: 'Bigger denominator means bigger fraction',
      bn: 'হর বড় হলে ভগ্নাংশ বড়',
    },
    topic: 'fractions',
    description:
      'The student compares fractions the way they compare whole numbers: 3 is bigger than 2, so 1/3 must be bigger than 1/2. They do not yet see that more equal parts makes each part smaller.',
    detectionRule:
      'Picks the fraction with the larger denominator when comparing unit fractions, or orders unit fractions from smallest to largest denominator.',
    exampleItem: 'Which is bigger, 1/3 or 1/2?',
    exampleWrongAnswer: '1/3',
    exampleCorrectAnswer: '1/2',
    aiBehaviour: {
      says: {
        bn: 'স্যার, ১/৩ বড়, কারণ ৩ তো ২-এর চেয়ে বড় সংখ্যা!',
        en: 'Sir, 1/3 is bigger, because 3 is a bigger number than 2!',
      },
      insistsWhen:
        'The teacher only states the rule ("bigger bottom, smaller fraction") or shows symbols without a picture.',
      convincedBy:
        'Sharing the same roti or paper strip into 2 and into 3 equal parts and comparing one piece of each.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Same roti, more people',
        description:
          'Fold or cut two identical paper rotis: one into 2 equal parts, one into 3. Hold up one piece of each.',
        example:
          '"If 2 friends share this roti and 3 friends share that one, who gets the bigger piece?"',
      },
      {
        kind: 'counter-example',
        title: 'Push the rule to absurdity',
        description:
          'Ask whether 1/100 is bigger than 1/2. Most students feel this is wrong, which breaks the rule.',
        example: '"So if 100 people share one roti, each person gets more than half?"',
      },
      {
        kind: 'student-explains',
        title: 'Explain it to Mitu',
        description:
          'Once one student sees it, ask them to explain to a classmate using the strips, in their own words.',
        example: '"Sabbir, can you show Mitu why your piece is smaller now?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_FRACTIONS,
      learningOutcome: 'Compare and order fractions using models and equivalent fractions.',
    },
    prevalence: 78,
  },
  {
    id: 'FR-02',
    title: {
      en: 'Add numerators and add denominators',
      bn: 'লবের সাথে লব, হরের সাথে হর যোগ',
    },
    topic: 'fractions',
    description:
      'The student adds "across": top plus top, bottom plus bottom. It feels natural because that is how multiplication of fractions works, and the answer looks like a fraction.',
    detectionRule:
      'For a/b + c/d, writes (a+c)/(b+d). Seen on any addition item with unlike or like denominators.',
    exampleItem: '1/2 + 1/3 = ?',
    exampleWrongAnswer: '2/5',
    exampleCorrectAnswer: '5/6',
    aiBehaviour: {
      says: {
        bn: '১ আর ১ মিলে ২, ২ আর ৩ মিলে ৫। তাই ২/৫। সহজ তো!',
        en: '1 and 1 make 2, 2 and 3 make 5. So 2/5. Easy!',
      },
      insistsWhen:
        'The teacher jumps straight to the LCM procedure without showing why adding across fails.',
      convincedBy:
        'The counter-example 1/2 + 1/2: adding across gives 2/4, which is still a half, not a whole.',
    },
    clearingMoves: [
      {
        kind: 'counter-example',
        title: 'Half plus half',
        description:
          'Ask for 1/2 + 1/2 using their method. They get 2/4 = 1/2. Two halves cannot make a half.',
        example: '"Half a roti plus half a roti. Is that still half a roti?"',
      },
      {
        kind: 'estimation',
        title: 'Is it bigger than each part?',
        description:
          'Before calculating, ask if the answer should be bigger than 1/2. 2/5 is smaller than 1/2.',
        example: '"You added something to 1/2. Can the answer be less than 1/2?"',
      },
      {
        kind: 'concrete-model',
        title: 'Same-size pieces first',
        description:
          'Use strips cut into sixths to show halves and thirds must be renamed into equal pieces before adding.',
        example: '"We can only count pieces when they are the same size. What size fits both?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_FRACTIONS,
      learningOutcome:
        'Add and subtract fractions with unlike denominators and explain the method.',
    },
    prevalence: 71,
  },
  {
    id: 'FR-03',
    title: {
      en: 'Parts do not need to be equal',
      bn: 'ভাগগুলো সমান হওয়া জরুরি নয়',
    },
    topic: 'fractions',
    description:
      'The student counts parts without checking that they are equal: one shaded piece out of three pieces is "1/3" even when the pieces are different sizes.',
    detectionRule:
      'Names a fraction for a shape split into unequal parts, or says one of 4 unequal pieces is 1/4.',
    exampleItem: 'A shape is cut into 3 unequal pieces and 1 is shaded. Is 1/3 shaded?',
    exampleWrongAnswer: 'Yes, 1/3',
    exampleCorrectAnswer: 'No, the parts are not equal',
    aiBehaviour: {
      says: {
        bn: 'তিনটা টুকরো, একটা রং করা, তাহলে ১/৩।',
        en: 'Three pieces, one coloured, so 1/3.',
      },
      insistsWhen:
        'Pictures are always drawn neatly in equal parts, so the equal-parts condition is never tested.',
      convincedBy:
        'A fair-share story: would you be happy with the smallest of three unequal pieces of cake?',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Unfair cake',
        description:
          'Cut a paper cake into 3 clearly unequal pieces and offer a student the smallest one as "their third".',
        example: '"Here is your 1/3. Happy?"',
      },
      {
        kind: 'peer-discussion',
        title: 'Sort the shapes',
        description:
          'Groups sort cards into "shows 1/3" and "does not show 1/3" and must justify each.',
        example: '"Put it in the yes pile only if you can prove the parts are equal."',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_FRACTIONS,
      learningOutcome: 'Represent fractions as equal parts of a whole and of a set.',
    },
    prevalence: 46,
  },
  {
    id: 'FR-04',
    title: {
      en: 'Equivalent fractions by adding the same number',
      bn: 'লব ও হরে একই সংখ্যা যোগ করে সমতুল ভগ্নাংশ',
    },
    topic: 'fractions',
    description:
      'The student makes "equivalent" fractions by adding the same number to the top and bottom, applying additive rather than multiplicative thinking.',
    detectionRule: 'For a/b = ?/n, answers a + (n - b). For example 2/3 = ?/6 gives 5.',
    exampleItem: '2/3 = ?/6',
    exampleWrongAnswer: '5',
    exampleCorrectAnswer: '4',
    aiBehaviour: {
      says: {
        bn: 'নিচে ৩ যোগ করে ৬ হলো, তাই উপরেও ৩ যোগ করব। ২ আর ৩ মিলে ৫।',
        en: 'I added 3 at the bottom to get 6, so I add 3 on top too. 2 plus 3 is 5.',
      },
      insistsWhen:
        'Examples only use doubling, where adding and multiplying can look alike to them.',
      convincedBy:
        'Drawing 2/3 and 5/6 as bars of the same length and seeing the shaded amounts differ.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Cut every piece again',
        description: 'Shade 2/3 of a strip, then cut each third in half. Count the new pieces.',
        example: '"Every piece became 2 pieces. So how many shaded pieces now?"',
      },
      {
        kind: 'counter-example',
        title: '1/2 and 2/3',
        description:
          'Adding 1 to top and bottom of 1/2 gives 2/3. Ask whether half a roti equals two-thirds of one.',
        example: '"Is 1/2 the same as 2/3? Your rule says yes."',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_FRACTIONS,
      learningOutcome: 'Generate equivalent fractions and simplify fractions.',
    },
    prevalence: 39,
  },
  {
    id: 'FR-05',
    title: {
      en: 'Compare fractions by the gap',
      bn: 'লব-হরের পার্থক্য দেখে তুলনা',
    },
    topic: 'fractions',
    description:
      'The student looks at how far the numerator is from the denominator. 3/4 and 5/6 are both "one away", so they must be equal.',
    detectionRule:
      'Says two fractions with the same numerator-denominator gap are equal, e.g. 3/4 = 5/6 or 2/5 = 4/7.',
    exampleItem: 'Which is bigger, 3/4 or 5/6?',
    exampleWrongAnswer: 'They are the same',
    exampleCorrectAnswer: '5/6',
    aiBehaviour: {
      says: {
        bn: 'দুটোতেই একটা করে টুকরো কম, তাই সমান।',
        en: 'Both are missing one piece, so they are equal.',
      },
      insistsWhen:
        'The teacher compares only by converting to common denominators without discussing the missing piece size.',
      convincedBy:
        'Seeing that the missing 1/6 is smaller than the missing 1/4, so 5/6 is closer to a whole.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'How big is the missing piece?',
        description: 'Line up strips for 3/4 and 5/6 and compare the gaps to the end of the whole.',
        example: '"Both are one piece short. Whose missing piece is smaller?"',
      },
      {
        kind: 'number-line',
        title: 'Distance to 1',
        description: 'Place both fractions on a number line from 0 to 1 and compare distance to 1.',
        example: '"Which one is closer to a full roti?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_FRACTIONS,
      learningOutcome: 'Compare and order fractions using models and equivalent fractions.',
    },
    prevalence: 24,
  },
  {
    id: 'FR-06',
    title: {
      en: 'Whole number times fraction multiplies top and bottom',
      bn: 'পূর্ণসংখ্যা দিয়ে গুণে লব ও হর দুটোই গুণ',
    },
    topic: 'fractions',
    description:
      'When multiplying a fraction by a whole number, the student multiplies both numerator and denominator, producing an equivalent fraction instead of a larger amount.',
    detectionRule: 'For n × a/b, writes (n×a)/(n×b). For example 3 × 2/5 = 6/15.',
    exampleItem: '3 × 2/5 = ?',
    exampleWrongAnswer: '6/15',
    exampleCorrectAnswer: '6/5 (1 1/5)',
    aiBehaviour: {
      says: {
        bn: '৩ দিয়ে গুণ, তাই উপরে ৩ নিচে ৩। ৬/১৫।',
        en: 'Times 3, so 3 on top and 3 on the bottom. 6/15.',
      },
      insistsWhen:
        'They have just practised equivalent fractions and the two procedures blur together.',
      convincedBy: 'Repeated addition: 2/5 + 2/5 + 2/5 counted on a strip gives 6 fifths.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Three plates of 2/5',
        description: 'Show three plates, each with 2/5 of a roti. Count the fifths altogether.',
        example: '"How many fifths are on all three plates?"',
      },
      {
        kind: 'estimation',
        title: 'Should it get bigger?',
        description:
          '6/15 equals 2/5, so three lots of something stayed the same. Ask if that makes sense.',
        example: '"You had three times as much roti. Why is the amount the same?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_FRACTIONS,
      learningOutcome: 'Multiply a fraction by a whole number and by a fraction.',
    },
    prevalence: 33,
  },

  // ---------------------------------------------------------------- Decimals
  {
    id: 'DE-01',
    title: {
      en: 'Longer decimal is bigger',
      bn: 'দশমিকের পরে অঙ্ক বেশি হলে সংখ্যা বড়',
    },
    topic: 'decimals',
    description:
      'The student treats the digits after the point as a whole number: 25 is bigger than 5, so 0.25 is bigger than 0.5.',
    detectionRule:
      'Picks the decimal with more digits after the point when comparing, e.g. 0.25 > 0.5 or orders 0.7, 0.65, 0.072 from smallest to largest.',
    exampleItem: 'Which is bigger, 0.25 or 0.5?',
    exampleWrongAnswer: '0.25',
    exampleCorrectAnswer: '0.5',
    aiBehaviour: {
      says: {
        bn: '০.২৫ বড়, কারণ ২৫ তো ৫-এর চেয়ে অনেক বড়।',
        en: '0.25 is bigger, because 25 is much bigger than 5.',
      },
      insistsWhen:
        'The teacher just says "add a zero to make them the same length" without meaning.',
      convincedBy: 'Money: 50 paisa versus 25 paisa, or shading 0.5 and 0.25 on a 10×10 grid.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Taka and paisa',
        description: 'Write 0.5 taka and 0.25 taka as paisa. Which would you rather have?',
        example: '"Half a taka or a quarter of a taka for your jhalmuri?"',
      },
      {
        kind: 'concrete-model',
        title: 'Hundred-square grid',
        description: 'Shade 0.5 and 0.25 on two 10×10 grids and compare.',
        example: '"Count the shaded squares. Which grid has more?"',
      },
      {
        kind: 'number-line',
        title: 'Place them on 0 to 1',
        description: 'Mark 0.5 at the middle and ask where 0.25 goes.',
        example: '"Is 0.25 past the middle or before it?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_DECIMALS,
      learningOutcome: 'Compare and order decimals using place value.',
    },
    prevalence: 74,
  },
  {
    id: 'DE-02',
    title: {
      en: 'Shorter decimal is bigger',
      bn: 'দশমিকের পরে অঙ্ক কম হলে সংখ্যা বড়',
    },
    topic: 'decimals',
    description:
      'Having learnt that tenths are bigger than hundredths, the student overcorrects: any number with only tenths beats one with hundredths, so 0.4 > 0.45.',
    detectionRule:
      'Picks the shorter decimal when the longer one is actually bigger, e.g. 0.4 > 0.45.',
    exampleItem: 'Which is bigger, 0.4 or 0.45?',
    exampleWrongAnswer: '0.4',
    exampleCorrectAnswer: '0.45',
    aiBehaviour: {
      says: {
        bn: '০.৪ বড়, কারণ দশমাংশ শতাংশের চেয়ে বড়।',
        en: '0.4 is bigger, because tenths are bigger than hundredths.',
      },
      insistsWhen:
        'The class has just been warned about "longer is bigger" and they apply the opposite rule.',
      convincedBy:
        'Writing 0.4 as 0.40 on a place-value chart and comparing 40 hundredths with 45 hundredths.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Place-value chart',
        description:
          'Put both numbers in ones / tenths / hundredths columns and compare column by column.',
        example: '"Same tenths. Now who has more hundredths?"',
      },
      {
        kind: 'counter-example',
        title: '0.4 vs 0.49',
        description: 'Ask whether 0.4 is bigger than 0.49. Their rule says yes; money says no.',
        example: '"40 paisa or 49 paisa?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_DECIMALS,
      learningOutcome: 'Compare and order decimals using place value.',
    },
    prevalence: 31,
  },
  {
    id: 'DE-03',
    title: {
      en: 'Multiplying by 10 adds a zero',
      bn: '১০ দিয়ে গুণ করলে শেষে শূন্য বসে',
    },
    topic: 'decimals',
    description:
      'The student carries over the whole-number shortcut "times 10, add a zero" to decimals, so 0.3 × 10 = 0.30.',
    detectionRule:
      'For a decimal × 10, appends a zero after the digits, e.g. 0.3 × 10 = 0.30 or 2.5 × 10 = 2.50.',
    exampleItem: '0.3 × 10 = ?',
    exampleWrongAnswer: '0.30',
    exampleCorrectAnswer: '3',
    aiBehaviour: {
      says: {
        bn: '১০ দিয়ে গুণ মানে একটা শূন্য বসাও। ০.৩০।',
        en: 'Times 10 means put a zero. 0.30.',
      },
      insistsWhen: 'The teacher repeats a different rule ("move the point") without showing why.',
      convincedBy:
        'Repeated addition: ten lots of 0.3 taka (30 paisa) is 3 taka, and 0.30 is still 30 paisa.',
    },
    clearingMoves: [
      {
        kind: 'counter-example',
        title: 'Did it grow?',
        description:
          '0.30 is the same as 0.3. Ask whether multiplying by 10 can leave a number unchanged.',
        example: '"Ten times as many 30-paisa coins. Still 30 paisa?"',
      },
      {
        kind: 'concrete-model',
        title: 'Digits move, not the point',
        description:
          'Use a place-value slider: every digit moves one column left when multiplied by 10.',
        example: '"The 3 was in tenths. Where does it go now?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_DECIMALS,
      learningOutcome: 'Multiply and divide decimals by 10, 100 and 1000.',
    },
    prevalence: 58,
  },
  {
    id: 'DE-04',
    title: {
      en: 'Multiplying always makes bigger',
      bn: 'গুণ করলে সবসময় বড় হয়',
    },
    topic: 'decimals',
    description:
      'From years of whole-number work the student believes multiplication always increases a number and division always decreases it.',
    detectionRule:
      'Says 12 × 0.5 is more than 12, or gives a smaller answer for division by a decimal less than 1 (20 ÷ 0.5 = 10).',
    exampleItem: 'Is 12 × 0.5 more or less than 12?',
    exampleWrongAnswer: 'More',
    exampleCorrectAnswer: 'Less (6)',
    aiBehaviour: {
      says: {
        bn: 'গুণ করলে তো বাড়ে, স্যার। এটা সবাই জানে।',
        en: 'Multiplying makes it grow, Sir. Everyone knows that.',
      },
      insistsWhen:
        'Only whole-number examples are used, or the teacher gives the answer without a context.',
      convincedBy: 'A context: 12 mangoes, you get "0.5 times" as many, i.e. half of them.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Half of the mangoes',
        description: 'Read "12 × 0.5" as "0.5 lots of 12". Half a lot of 12 mangoes is 6.',
        example: '"If I give you half a basket of 12 mangoes, how many?"',
      },
      {
        kind: 'estimation',
        title: 'Times less than one',
        description: 'Sort cards: × 2, × 1, × 0.5, × 0.1. What happens to 12 each time?',
        example: '"Times 1 keeps it the same. What about times less than 1?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_DECIMALS,
      learningOutcome: 'Multiply and divide decimals and estimate the size of the result.',
    },
    prevalence: 66,
  },
  {
    id: 'DE-05',
    title: {
      en: 'Decimal point separates two whole numbers',
      bn: 'দশমিক বিন্দু দুটি আলাদা সংখ্যা ভাগ করে',
    },
    topic: 'decimals',
    description:
      'The student treats each side of the point as a separate whole number, so 0.9 + 0.3 = 0.12 and 2.5 + 1.7 = 3.12.',
    detectionRule:
      'Adds the digits after the point as a whole number without carrying, e.g. 0.9 + 0.3 = 0.12.',
    exampleItem: '0.9 + 0.3 = ?',
    exampleWrongAnswer: '0.12',
    exampleCorrectAnswer: '1.2',
    aiBehaviour: {
      says: {
        bn: 'বামে ০ আর ০ মিলে ০, ডানে ৯ আর ৩ মিলে ১২। তাই ০.১২।',
        en: 'On the left 0 and 0 is 0, on the right 9 and 3 is 12. So 0.12.',
      },
      insistsWhen: 'Problems are set as bare numbers with no unit or context.',
      convincedBy:
        'Money: 90 paisa plus 30 paisa is 1 taka 20 paisa, so the answer must be more than 1.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Paisa add up',
        description: 'Add 0.9 taka and 0.3 taka with coins and notes.',
        example: '"90 paisa and 30 paisa. Do you have more than one taka?"',
      },
      {
        kind: 'estimation',
        title: 'Sense check',
        description: 'Both numbers are close to 1. Can their sum be less than either of them?',
        example: '"0.12 is smaller than 0.9. Did adding make it smaller?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_DECIMALS,
      learningOutcome: 'Add and subtract decimals using place value.',
    },
    prevalence: 37,
  },

  // ---------------------------------------------------------------- Ratio
  {
    id: 'RA-01',
    title: {
      en: 'Ratio as a difference',
      bn: 'অনুপাতকে পার্থক্য হিসেবে দেখা',
    },
    topic: 'ratio',
    description:
      'The student keeps the difference between quantities constant instead of the multiplicative relationship. To scale 2:3 they add 2 to each part and get 4:5.',
    detectionRule:
      'Scales a ratio by adding the same amount to both parts, e.g. 2:3 = 4:5 or 6:? from 3:5 gives 8.',
    exampleItem: 'A recipe uses 2 cups rice to 3 cups water. With 4 cups rice, how much water?',
    exampleWrongAnswer: '5 cups',
    exampleCorrectAnswer: '6 cups',
    aiBehaviour: {
      says: {
        bn: 'চাল ২ কাপ বেড়েছে, তাই পানিও ২ কাপ বাড়বে। ৫ কাপ।',
        en: 'The rice went up by 2 cups, so the water goes up by 2 too. 5 cups.',
      },
      insistsWhen: 'The numbers are small enough that adding "looks right".',
      convincedBy:
        'Doubling the whole recipe in a table: two lots of 2:3 is 4:6, and asking whose khichuri would be too dry.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Ratio table',
        description: 'Build the recipe one batch at a time in a table: 2:3, 4:6, 6:9.',
        example: '"One batch more means another 2 cups rice and another 3 cups water."',
      },
      {
        kind: 'counter-example',
        title: 'Big jump',
        description: 'Using their rule, 2:3 becomes 100:101. Is that still the same recipe?',
        example: '"100 cups rice with 101 cups water. Will that cook the same?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_RATIO,
      learningOutcome: 'Form equivalent ratios and solve simple proportion problems.',
    },
    prevalence: 62,
  },
  {
    id: 'RA-02',
    title: {
      en: 'Reversing the order in a ratio',
      bn: 'অনুপাতে ক্রম উল্টে ফেলা',
    },
    topic: 'ratio',
    description:
      'The student writes the quantities in the order they notice them rather than the order asked, so "boys to girls" becomes girls:boys.',
    detectionRule:
      'Gives the correct two numbers in the wrong order, e.g. 18:22 when asked for girls to boys with 22 girls.',
    exampleItem: 'A class has 18 boys and 22 girls. Write the ratio of girls to boys.',
    exampleWrongAnswer: '18:22 (9:11)',
    exampleCorrectAnswer: '22:18 (11:9)',
    aiBehaviour: {
      says: {
        bn: 'প্রশ্নে আগে ছেলেদের কথা আছে, তাই ১৮:২২।',
        en: 'The question mentions boys first, so 18:22.',
      },
      insistsWhen: 'They think a ratio is "just the two numbers" and order does not matter.',
      convincedBy:
        'Reading the ratio back as a sentence: "for every 18 girls there are 22 boys". Is that true?',
    },
    clearingMoves: [
      {
        kind: 'student-explains',
        title: 'Say it as a sentence',
        description: 'Ask the student to read their ratio aloud as "for every ... there are ...".',
        example: '"Read your answer to me as a sentence about girls."',
      },
      {
        kind: 'counter-example',
        title: 'Swap the drink',
        description: 'Sherbet 1:4 syrup to water versus 4:1. Which would you drink?',
        example: '"Same numbers, different order. Same sherbet?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_RATIO,
      learningOutcome:
        'Express the relationship between two quantities as a ratio in the given order.',
    },
    prevalence: 41,
  },
  {
    id: 'RA-03',
    title: {
      en: 'Part-to-part read as part-to-whole',
      bn: 'অংশ:অংশ অনুপাতকে অংশ:সমগ্র ভাবা',
    },
    topic: 'ratio',
    description:
      'Given a ratio like 2:3, the student assumes the first part is 2/3 of the total rather than 2/5.',
    detectionRule:
      'Converts a:b straight to a/b as the fraction of the whole, e.g. 2:3 boys to girls means 2/3 are boys.',
    exampleItem: 'Boys to girls is 2:3. What fraction of the class are boys?',
    exampleWrongAnswer: '2/3',
    exampleCorrectAnswer: '2/5',
    aiBehaviour: {
      says: {
        bn: '২:৩ মানে তো ২/৩। একই জিনিস।',
        en: '2:3 just means 2/3. Same thing.',
      },
      insistsWhen: 'The teacher writes ratios with a fraction bar.',
      convincedBy: 'Counting a picture of 2 boys and 3 girls: 5 children, 2 of them boys.',
    },
    clearingMoves: [
      {
        kind: 'concrete-model',
        title: 'Count the whole group',
        description: 'Draw 2 boys and 3 girls. How many children altogether? How many are boys?',
        example: '"Out of all 5 children, how many are boys?"',
      },
      {
        kind: 'peer-discussion',
        title: 'Bar model',
        description: 'Draw a bar split into 2 + 3 equal boxes and label the whole.',
        example: '"What does the whole bar stand for?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_RATIO,
      learningOutcome: 'Relate ratios to fractions of a whole.',
    },
    prevalence: 44,
  },
  {
    id: 'RA-04',
    title: {
      en: 'Sharing in a ratio by dividing by each term',
      bn: 'অনুপাতে ভাগ করতে প্রতিটি পদ দিয়ে ভাগ',
    },
    topic: 'ratio',
    description:
      'To share an amount in a ratio, the student divides the amount by each term separately, so 30 shared in 2:3 becomes 15 and 10.',
    detectionRule: 'Shares N in a:b as N÷a and N÷b. The two shares do not add up to N.',
    exampleItem: 'Share 30 taka between Rina and Tomal in the ratio 2:3.',
    exampleWrongAnswer: '15 taka and 10 taka',
    exampleCorrectAnswer: '12 taka and 18 taka',
    aiBehaviour: {
      says: {
        bn: '৩০-কে ২ দিয়ে ভাগ ১৫, ৩ দিয়ে ভাগ ১০। হয়ে গেল।',
        en: '30 divided by 2 is 15, divided by 3 is 10. Done.',
      },
      insistsWhen: 'Nobody checks whether the shares add up to the total.',
      convincedBy: 'Adding the shares back: 15 + 10 = 25, so 5 taka went missing.',
    },
    clearingMoves: [
      {
        kind: 'counter-example',
        title: 'Where did 5 taka go?',
        description: 'Ask them to add the two shares and compare with 30.',
        example: '"You started with 30 taka. Who took the other 5?"',
      },
      {
        kind: 'concrete-model',
        title: 'Deal it out in rounds',
        description:
          'Each round Rina gets 2 coins and Tomal gets 3. How many rounds until 30 coins are gone?',
        example: '"Each round uses 5 taka. How many rounds?"',
      },
    ],
    nctb: {
      classLevel: 7,
      chapter: NCTB_RATIO,
      learningOutcome: 'Divide a quantity in a given ratio.',
    },
    prevalence: 36,
  },
]
