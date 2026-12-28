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
    { q: 'Do I pay for my first paper?', a: 'No. Sign in with Google and your first paper is free, one for each new Google account. We never ask for a card at that point. Accounts made with an email and password do not get the free paper.' },
    { q: 'Can I handwrite my answers?', a: 'Yes. Write on a tablet with a stylus, photograph your page, or type. Switch between them from one question to the next. Before anything is marked you see what was read and can correct it.' },
    {
      q: 'How reliable is the AI marking?',
      a: 'We have not published accuracy figures yet, and AI can misread handwriting or misjudge a method. So you see what was read before marking, you can correct it, and each mark points to a scheme line you can check. Use the result as practice feedback, not as an official grade.',
    },
    {
      q: 'Which mark scheme does it mark against?',
      a: 'The official one, if you upload it; the result is labelled "official scheme (uploaded)". If you do not, the AI drafts a scheme from the questions and every result is labelled "AI-written scheme, check against the official one".',
    },
    { q: 'How long are my photos kept?', a: 'Pictures of your papers and answers are deleted after 90 days. Pictures you save inside a note stay until you remove them. Your marks and feedback text stay in your account for your notebook, and you can delete a paper and its data whenever you like.' },
    { q: 'What can I get marked?', a: 'Maths papers (Pure, Mechanics and Statistics) from Cambridge and Edexcel, in English. Physics and other boards are planned for later.' },
    { q: 'Is this a substitute for a teacher?', a: 'No. It gives quick practice feedback in between lessons.' },
    { q: 'Are you connected to the exam boards?', a: `No. Cambridge and Pearson Edexcel are not involved and do not endorse ${brand.name}.` },
    { q: 'What happens if the AI gets a mark wrong?', a: 'Answers it is unsure about show "needs review", and you can fix what was read before anything is marked.' },
    { q: 'Will it do my paper for me?', a: 'No. It marks the answers you wrote and explains the scheme. It does not write answers for you.' },
    { q: 'What does it cost after the first paper?', a: 'Marking uses credits, with no subscription, and the price of each thing is shown before you start. The prices page lists them. Buying credits on this address is not open yet.' },
  ];
}

export const HOW_IT_WORKS = [
  { title: 'Upload', body: 'Add the past paper you want to work on, as photos or a PDF. It is your own paper, not a fixed question bank.' },
  { title: 'Answer', body: 'Use a stylus, photograph your handwriting, or type: whichever is quickest for you.' },
  { title: 'Confirm the reading', body: 'The parts it is least sure of are listed first. Correct them, then mark what you have confirmed.' },
  { title: 'Read your marks', body: 'Each mark is tied to a scheme line, with a note on what to change next time.' },
];

export const WHY_DIFFERENT = [
  { title: 'The whole paper you choose', body: 'Bring any Cambridge or Edexcel Maths paper as a PDF or photos. There is no fixed question bank to work within.' },
  { title: 'Your working is marked, not just your answer', body: 'Method and accuracy are marked line by line against the scheme, so you can see exactly where a method mark was lost.' },
  { title: 'A check before any mark', body: 'A review step lists doubtful readings first, so you can correct them before a single mark is given.' },
];

export const CAN_DO = [
  'Mark a Cambridge or Edexcel Maths paper you upload, line by line, against a mark scheme.',
  'Show you what it read from your handwriting before marking, with the doubtful parts first.',
  'Tell you whether the scheme used was the official one you uploaded or one the AI drafted.',
  'Collect your lost marks in a notebook you can practise from.',
];

export const CANNOT_DO = [
  'Guarantee accuracy. We have not published accuracy figures, and AI can misread or misjudge.',
  'Give an official grade. Your teacher and the exam board decide real grades.',
  'Replace your teacher, or write your answers for you.',
  'Mark other subjects or boards yet. Maths for Cambridge and Edexcel, in English, for now.',
];

export const TRUST_POINTS = [
  { title: 'Your work stays private', body: 'Your papers and answers belong to you. We do not sell them, and there are no ads.' },
  { title: 'Photos removed after 90 days', body: 'Your marks and feedback stay so your notebook is kept. Delete a paper at any time and its files go with it.' },
  { title: 'Clear scheme labels', body: 'Each result states whether it was marked against the official scheme or an AI-written one.' },
];

export const AUDIENCES = [
  { slug: 'students', title: 'Students', body: 'Work out where your marks went and what to fix before the exam.', cta: 'For students' },
  { slug: 'parents', title: 'Parents', body: 'Marking that explains itself, for your child’s maths practice. No ads and no pressure.', cta: 'For parents' },
  { slug: 'teachers', title: 'Teachers', body: 'Feedback tied to the mark scheme that your students can use between lessons.', cta: 'For teachers' },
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
  h1: 'Past paper marking that shows you where every mark went.',
  sub: 'Bring a Cambridge or Edexcel maths past paper, answer by hand or by typing, and get each mark explained against the mark scheme. Sign in with Google and your first paper is free.',
  cta: 'Mark my first paper free',
  secondary: 'Look at a marked example',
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
        title: `Maths past paper marking for students: see where you lost marks | ${brand.name}`,
        description: 'Get your own maths past paper marked against the scheme, tag each mistake and build a practice notebook. Sign in with Google for a free first paper.',
        h1: 'Know exactly where your maths marks went.',
        sub: 'Every lost mark is explained, tagged by the kind of mistake, and saved in a notebook so you know what to practise before the exam.',
        cta: 'Find my lost marks (free first paper)',
        secondary: { label: 'See a marked example', href: '/#example' },
        sections: [
          { heading: 'Your paper, your working', body: ['Upload a Cambridge or Edexcel Maths paper you have already done, or one you want to try. Answer with a stylus, a photo of your handwriting, or typing.', 'Marks follow your method and accuracy line by line against the scheme, so you can see exactly where a method mark was won or lost.'] },
          { heading: 'You check what we read first', body: [REVIEW_STEP_COPY] },
          { heading: 'The mistake notebook', body: ['Lost marks become a tagged list by topic: careless, concept, method or time. Come back to it before the real exam to see what is worth practising.'] },
          { heading: 'What the free paper includes', body: ['Signing in with Google gives one free paper. No card is asked for. After that you buy credits, and the price is shown before you start.'] },
        ],
        faq: landingFaq(brand).filter((f) => ['How reliable is the AI marking?', 'Which mark scheme does it mark against?', 'Will it do my paper for me?'].includes(f.q)),
      };
    case 'parents':
      return {
        slug,
        title: `Maths past paper practice for your child, marked and explained | ${brand.name}`,
        description: 'Each mark is tied to the mark scheme, your child confirms what was read before marking, and photos are deleted after 90 days. No ads.',
        h1: 'Maths practice for your child, marked with the reasons shown.',
        sub: 'Each mark is tied to the mark scheme and your child confirms what was read before marking. Photos are deleted after 90 days. There are no ads.',
        cta: 'See how it works',
        secondary: { label: 'Read our privacy promise', href: '/privacy' },
        sections: [
          { heading: 'What your child does and sees', body: ['They upload a past paper, answer it, check what the AI read from their handwriting, and then see each mark explained against a scheme line.'] },
          { heading: 'How marking works, and what a human can check', body: [REVIEW_STEP_COPY, LIMITS_COPY] },
          { heading: 'Privacy and data, in plain English', body: [PRIVACY_PROMISE, 'Only the signed-in account sees the work. Staff access for support is limited and logged.'] },
          { heading: 'Prices', body: ['Signing in with Google gives one free paper. After that, credit packs start at $3, with no subscription. The prices page lists what each thing costs.'] },
          { heading: 'Is it a replacement for a tutor?', body: ['No. It gives fast practice feedback between lessons. Your child’s teacher and the exam board decide real grades.'] },
        ],
        faq: landingFaq(brand).filter((f) => ['Do I pay for my first paper?', 'How long are my photos kept?', 'Are you connected to the exam boards?', 'What does it cost after the first paper?'].includes(f.q)),
      };
    case 'teachers':
      return {
        slug,
        title: `Maths past paper feedback for your students, tied to the scheme | ${brand.name}`,
        description: 'Marks that cite a scheme line, a review step before marking, and clear labels whenever the AI wrote the scheme. Try it with your students.',
        h1: 'Scheme-based maths feedback your students can use between lessons.',
        sub: 'Each mark cites a scheme line, students confirm what the AI read before marking, and any AI-drafted scheme is clearly labelled.',
        cta: 'Try it on a paper',
        secondary: { label: 'Read about limits', href: '/#limits' },
        sections: [
          { heading: 'How marks tie to scheme lines', body: ['Each awarded or lost mark points to the scheme line it came from, with a plain-English reason, so a student can see why a method mark was or was not given.'] },
          { heading: 'The review step', body: [REVIEW_STEP_COPY] },
          { heading: 'AI-scheme labelling', body: [AI_SCHEME_LABEL, 'If an official scheme is uploaded, results say: marked against the official scheme you uploaded.'] },
          { heading: 'What is not built yet', body: ['Class dashboards are not built yet. If you would like to try the tool with students, get in touch for a pilot.'] },
          { heading: 'Data policy', body: [PRIVACY_PROMISE] },
        ],
        faq: landingFaq(brand).filter((f) => ['How reliable is the AI marking?', 'Is this a substitute for a teacher?', 'Are you connected to the exam boards?'].includes(f.q)),
      };
  }
}

/** The two ways in, shown right under the hero. Only things the product does today. */
export const WAYS_IN = [
  { title: 'Mark your own paper', body: 'Add a past paper as photos or a PDF, answer it, and read the reason for every mark. Sign in with Google and your first paper is free.', href: '/register', cta: 'Upload my paper' },
  { title: 'Practise past paper bundles', body: 'Choose a bundle by exam type and subject, work through the papers online and have them marked.', href: '/bundles', cta: 'Browse bundles' },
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
