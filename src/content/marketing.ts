/**
 * Marketing and legal copy. Source of truth: product/design/positioning.md (rules: claims only when measured, no
 * invented statistics, testimonials or user counts, examples labelled "example", calm tone, no fake urgency).
 * The product name is never typed here: functions take `brand` and build the text from brand.ts.
 */
import type { Brand } from '@/config/brandDefaults';

export interface Faq {
  q: string;
  a: string;
}

/** FAQ from positioning.md. The same list feeds the visible accordion and the FAQPage JSON-LD (only visible FAQs are marked up). */
export function landingFaq(brand: Brand): Faq[] {
  return [
    { q: 'Is the first paper really free?', a: 'Yes. Signing in with Google gives one free paper, one for each new Google account. No card is asked for. Accounts made with an email and password do not get it.' },
    { q: 'Can I write my answers on the screen?', a: 'Yes. On a tablet, write straight onto the page with a stylus, or photograph your handwriting, or type. You can mix them from one question to the next, and you check what we read before anything is marked.' },
    {
      q: 'How accurate is the marking?',
      a: 'We have not published accuracy figures yet. AI can misread handwriting or misjudge a method. That is why you see what we read first, can correct it, and every mark points to a scheme line you can check. Treat the result as practice feedback, not an official grade.',
    },
    {
      q: 'Do you use the official mark scheme?',
      a: 'If you upload it, yes, and we label it "official scheme (uploaded)". If not, the AI writes a scheme from the questions and we label every result "AI-written scheme, check against the official one".',
    },
    { q: 'How long do you keep photos?', a: 'Images of your papers and answers are deleted after 90 days; pictures you save inside a note stay until you remove them. Marks and feedback text stay in your account so you can keep your notebook. You can delete a paper and its data at any time.' },
    { q: 'Which boards and subjects?', a: 'Maths (Pure, Mechanics, Statistics) for Cambridge and Edexcel, in English. Physics and other boards later.' },
    { q: 'Do you replace a teacher?', a: 'No. It gives fast practice feedback between lessons.' },
    { q: 'Is it affiliated with exam boards?', a: `No. Cambridge and Pearson Edexcel are not involved and do not endorse ${brand.name}.` },
    { q: 'What if the AI gets a mark wrong?', a: 'Flagged answers show "needs review". You can also fix what we read before anything is marked.' },
    { q: 'Does it write my answers?', a: 'No. It marks yours and explains the scheme; it does not do your paper for you.' },
    { q: 'What does it cost after the first paper?', a: 'You buy credits and spend them on what you need: packs start at $3, and the price of each thing is shown before you start. There is no subscription. See the prices page.' },
  ];
}

export const HOW_IT_WORKS = [
  { title: 'Upload', body: 'Add your past paper as photos or a PDF. Your own paper, not a fixed question bank.' },
  { title: 'Answer', body: 'Write with a stylus, photograph your handwriting, or type. Whatever suits you.' },
  { title: 'Check what we read', body: 'Doubtful readings come first. Fix them, then mark only what you confirm.' },
  { title: 'See your marks', body: 'Every mark points to a scheme line, with what to fix next time.' },
];

export const WHY_DIFFERENT = [
  { title: 'Your paper, the whole paper', body: 'Upload any Cambridge or Edexcel Maths paper (PDF or photos), not a fixed question bank.' },
  { title: 'Your working, marked', body: 'Marks follow method and accuracy line by line against the scheme, so you see where the method marks went.' },
  { title: 'You check what we read', body: 'A review step puts doubtful readings at the top so you correct them before any mark is given.' },
];

export const CAN_DO = [
  'Mark an uploaded Cambridge or Edexcel Maths paper, line by line, against a mark scheme.',
  'Show you what it read from your handwriting first, with doubtful parts at the top.',
  'Say whether the scheme is the official one you uploaded or one the AI wrote.',
  'Turn lost marks into a notebook you can practise from.',
];

export const CANNOT_DO = [
  'Guarantee accuracy. We have not published accuracy figures, and AI can misread or misjudge.',
  'Give an official grade. Your teacher and the exam board decide real grades.',
  'Replace your teacher, or write your answers for you.',
  'Mark other subjects or boards yet. Maths for Cambridge and Edexcel, in English, for now.',
];

export const TRUST_POINTS = [
  { title: 'Private by design', body: 'Your papers and answers are yours. We do not sell them and there are no ads.' },
  { title: 'Photos deleted after 90 days', body: 'Marks and feedback stay so you keep your notebook. Delete a paper any time and its files go with it.' },
  { title: 'Honest scheme labels', body: 'Every result says whether it was marked against the official scheme or an AI-written one.' },
];

export const AUDIENCES = [
  { slug: 'students', title: 'Students', body: 'Find the marks you lost and fix them for next time.', cta: 'For students' },
  { slug: 'parents', title: 'Parents', body: 'Careful, explained marking for your child’s maths practice, with no ads and no pressure.', cta: 'For parents' },
  { slug: 'teachers', title: 'Teachers', body: 'Mark-scheme-linked feedback your students can use between lessons.', cta: 'For teachers' },
];

export const PRIVACY_PROMISE =
  'Your papers and answers are yours. We use them to mark your work. We do not sell them and there are no ads. Photos and scans are deleted after 90 days. Delete a paper any time and its files go with it.';

export const AI_SCHEME_LABEL =
  'This mark scheme was written by AI because no official scheme was uploaded. It may differ from the real one. Check it against the official scheme when you can.';

export const REVIEW_STEP_COPY = 'Before marking, you see what we read from your handwriting. Doubtful parts come first. Fix them and mark only what you confirm.';

export const LIMITS_COPY = 'AI marking can be wrong. Use it to practise and find gaps; your teacher and the exam board decide real grades.';

export const boardDisclaimer = (brand: Brand) => `Cambridge and Pearson Edexcel are not involved with ${brand.name} and do not endorse it.`;

/** Hero sets from positioning.md: A on the home page, C for students, D for parents. */
export const HERO_A = {
  h1: 'Get your own maths paper marked, line by line.',
  sub: 'Upload a Cambridge or Edexcel past paper, write your answers on screen or photograph them, and see every mark explained against the scheme. Your first paper is free when you sign in with Google.',
  cta: 'Mark my first paper free',
  secondary: 'See a marked example',
  small: 'Free with Google sign-in. No card needed.',
};

export interface AudiencePage {
  slug: 'students' | 'parents' | 'teachers';
  title: string;
  description: string;
  h1: string;
  sub: string;
  cta: string;
  secondary: { label: string; href: string };
  sections: Array<{ heading: string; body: string[] }>;
  faq: Faq[];
}

export function audiencePage(slug: AudiencePage['slug'], brand: Brand): AudiencePage {
  switch (slug) {
    case 'students':
      return {
        slug,
        title: `Find the marks you lost and fix them for next time | ${brand.name}`,
        description: 'See where each mark went on your own maths paper, tag the mistake, and build a notebook of what to practise. Your first paper is free when you sign in with Google.',
        h1: 'Find the marks you lost. Fix them for next time.',
        sub: 'See where each mark went, tag the mistake, and build a notebook that shows what to practise before the real exam.',
        cta: 'Find my lost marks (free first paper)',
        secondary: { label: 'See a marked example', href: '/#example' },
        sections: [
          { heading: 'Your paper, your working', body: ['Upload a Cambridge or Edexcel Maths paper you have already done, or one you want to try. Answer with a stylus, a photo of your handwriting, or typing.', 'Marks follow your method and accuracy line by line against the scheme, so you can see exactly where a method mark was won or lost.'] },
          { heading: 'You check what we read first', body: [REVIEW_STEP_COPY] },
          { heading: 'The mistake notebook', body: ['Lost marks become a tagged list by topic: careless, concept, method or time. Come back to it before the real exam to see what is worth practising.'] },
          { heading: 'What the free paper includes', body: ['Signing in with Google gives one free paper. No card is asked for. After that you buy credits, and the price is shown before you start.'] },
        ],
        faq: landingFaq(brand).filter((f) => ['How accurate is the marking?', 'Do you use the official mark scheme?', 'Does it write my answers?'].includes(f.q)),
      };
    case 'parents':
      return {
        slug,
        title: `Careful, explained marking for your child's maths practice | ${brand.name}`,
        description: 'Marks tied to the mark scheme, work shown back to the student before marking, photos deleted after 90 days. No ads, no pressure.',
        h1: 'Careful, explained marking for your child’s maths practice.',
        sub: 'Marks tied to the mark scheme, work shown back to the student before marking, photos deleted after 90 days. No ads, no pressure.',
        cta: 'See how it works',
        secondary: { label: 'Read our privacy promise', href: '/privacy' },
        sections: [
          { heading: 'What your child does and sees', body: ['They upload a past paper, answer it, check what the AI read from their handwriting, and then see each mark explained against a scheme line.'] },
          { heading: 'How marking works, and what a human can check', body: [REVIEW_STEP_COPY, LIMITS_COPY] },
          { heading: 'Privacy and data, in plain English', body: [PRIVACY_PROMISE, 'Only the signed-in account sees the work. Staff access for support is limited and logged.'] },
          { heading: 'Prices', body: ['Signing in with Google gives one free paper. After that, credit packs start at $3, with no subscription. The prices page lists what each thing costs.'] },
          { heading: 'Is it a replacement for a tutor?', body: ['No. It gives fast practice feedback between lessons. Your child’s teacher and the exam board decide real grades.'] },
        ],
        faq: landingFaq(brand).filter((f) => ['Is the first paper really free?', 'How long do you keep photos?', 'Is it affiliated with exam boards?', 'What does it cost after the first paper?'].includes(f.q)),
      };
    case 'teachers':
      return {
        slug,
        title: `Mark-scheme-linked feedback your students can use | ${brand.name}`,
        description: 'Every mark points to a scheme line, students check what the AI read before marking, and AI-written schemes are always labelled.',
        h1: 'Mark-scheme-linked feedback your students can use between lessons.',
        sub: 'Every mark points to a scheme line. Students check what the AI read before anything is marked, and AI-written schemes are always labelled.',
        cta: 'Try it on a paper',
        secondary: { label: 'Read about limits', href: '/#limits' },
        sections: [
          { heading: 'How marks tie to scheme lines', body: ['Each awarded or lost mark points to the scheme line it came from, with a plain-English reason, so a student can see why a method mark was or was not given.'] },
          { heading: 'The review step', body: [REVIEW_STEP_COPY] },
          { heading: 'AI-scheme labelling', body: [AI_SCHEME_LABEL, 'If an official scheme is uploaded, results say: marked against the official scheme you uploaded.'] },
          { heading: 'What is not built yet', body: ['Class dashboards are not built yet. If you would like to try the tool with students, get in touch for a pilot.'] },
          { heading: 'Data policy', body: [PRIVACY_PROMISE] },
        ],
        faq: landingFaq(brand).filter((f) => ['How accurate is the marking?', 'Do you replace a teacher?', 'Is it affiliated with exam boards?'].includes(f.q)),
      };
  }
}

/** The two ways in, shown right under the hero. Only things the product does today. */
export const WAYS_IN = [
  { title: 'Get your own paper marked', body: 'Add a past paper as photos or a PDF, answer it, and see every mark explained. Your first paper is free when you sign in with Google.', href: '/register', cta: 'Upload my paper' },
  { title: 'Practise past paper bundles', body: 'Browse bundles of papers by exam type and subject, attempt them online and get them marked.', href: '/bundles', cta: 'Browse bundles' },
];

/** The example report. Invented numbers for an illustration, and labelled as such on the page. */
export const EXAMPLE_REPORT = {
  title: 'Your report, paper by paper',
  lead: 'After marking you see where the marks went, which questions cost you most and what to practise next.',
  score: 56,
  outOf: 75,
  bars: [
    { label: 'Method marks', got: 34, of: 40 },
    { label: 'Accuracy marks', got: 17, of: 27 },
    { label: 'Independent marks', got: 5, of: 8 },
  ],
  next: ['Trigonometric equations: check every angle in the range.', 'Factorising: expand your brackets once to catch sign slips.'],
};

/**
 * The animated walkthroughs. `soon` marks a feature we have not built: the page must label it.
 * Each caption is one step of the animation; the scenes in DemoScenes follow the same order.
 */
export const DEMOS = [
  {
    id: 'paper',
    href: '/features/past-paper-marking',
    soon: false,
    title: 'Answer a paper and see every mark',
    captions: [
      'Open a question from your paper.',
      'Write your answer: stylus, photo or typing.',
      'Check what we read before anything is marked.',
      'The method mark is awarded.',
      'The accuracy mark for 120° is awarded.',
      'The missing angle loses a mark, and you see why.',
      'The score is saved with the rest of the paper.',
      'Then see what to practise next.',
    ],
  },
  {
    id: 'notes',
    href: '/features/notes',
    soon: true,
    title: 'Papers, handwriting and AI in one note',
    captions: [
      'Put questions from different papers on one page.',
      'Work through the first in your own handwriting.',
      'Then the second, from another paper.',
      'Add a sketch and a reminder your way.',
      'The AI reads it all: what is strong and what is not.',
      'It points to the exact line with the mistake.',
      'It asks a question, and you answer it.',
      'Your note is corrected in your own words.',
      'It sets a practice question and checks your answer.',
    ],
  },
  {
    id: 'video',
    href: '/features/ai-video-explanations',
    soon: true,
    title: 'Watch an explanation of your own mistake',
    /** What the preview video says, for anyone who cannot watch it. */
    captions: [
      'You answered x = 120°. There is a second answer.',
      'This is cos x, from 0° to 360°.',
      'You need the places where the curve is at −½.',
      'It gets there once on the way down, and again on the way back up.',
      'Both sit 60° either side of 180°, at 120° and 240°.',
      'Next time, check the whole range before you stop.',
    ],
  },
] as const;

export const DEMOS_HEAD = {
  title: 'See how it works',
  lead: 'They play as you scroll. Parts marked "Coming soon" are being built and are not available yet.',
  costNote: 'AI help in notes and AI videos will use credits, and you will see an estimate before you start.',
};
