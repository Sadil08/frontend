/**
 * Guides: a few long, useful pages for the searches a student really types. Rules (product/SEO-STARTER-PAGES.md):
 * one or two sentence answer first, claims only when true and measured, no invented numbers or reviews, nothing about
 * notes, chat or video lessons until they are switched on. Change `updated` only when the text really changes.
 */
import type { Brand } from '@/config/brandDefaults';
import { boardDisclaimer, type Faq } from './marketing';

export const GUIDE_AUTHOR = { name: 'Sadil Perera Ephraims', role: 'Founder' };

export interface GuideSection {
  heading: string;
  /** The one or two sentence answer, shown first and in bold. */
  answer?: string;
  body: string[];
  list?: string[];
}

export interface Guide {
  slug: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  /** Answer right under the title: what a reader gets from this page. */
  answer: string;
  published: string; // ISO date
  updated: string; // ISO date
  sections: GuideSection[];
  faq: Faq[];
  related: string[];
}

export const GUIDE_SLUGS = [
  'how-to-mark-your-own-maths-past-paper',
  'method-marks-accuracy-marks-explained',
  'can-ai-mark-maths-past-papers',
  'maths-past-paper-revision-plan',
  'igcse-a-level-maths-past-papers-marked-online',
] as const;

/** "Built for Cambridge and Edexcel, other papers work with a labelled AI-written scheme": the one scope sentence everywhere. */
export const scopeLine = (brand: Brand): string =>
  `${brand.name} is built and tested for Cambridge and Edexcel maths. You can also upload other papers: the AI writes a scheme and labels the result as AI-written, so check it. We have not measured accuracy outside Cambridge and Edexcel yet.`;

export const formatDate = (iso: string): string =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function guides(brand: Brand): Guide[] {
  const n = brand.name;
  const SCOPE_LINE = scopeLine(brand);
  return [
    {
      slug: 'how-to-mark-your-own-maths-past-paper',
      name: 'How to mark your own maths past paper',
      title: `Marking your own maths past paper: a step-by-step method | ${n}`,
      description: 'A practical method for marking a maths past paper yourself against the mark scheme, so you find exactly where marks were lost and what to fix.',
      h1: 'Marking your own maths past paper, one line at a time',
      answer: 'Take the mark scheme that belongs to the paper, work through your answer line by line, tick every mark your working earns, and write a short reason next to each one you lose. Then practise those reasons, not only the paper.',
      published: '2026-12-24',
      updated: '2026-12-28',
      sections: [
        {
          heading: 'Which mark scheme do I need?',
          answer: 'The one printed for the exact paper you sat.',
          body: ['Papers and schemes come in pairs, and the numbers in a scheme only make sense next to their own paper. If you do not have the official one, treat any scheme you find as a guide, and check your result against the official one when you can.'],
        },
        {
          heading: 'What does marking line by line involve?',
          answer: 'Tick each line of working that earns a mark and write the mark code beside it, such as M1 or A1.',
          body: [
            'A scheme does not only ask whether the final answer is right. It gives marks for the method and for the accuracy of the result, so mark your working, not just your answer. Use a pen colour you do not otherwise use, so you can see later what you added.',
            'Mark honestly. If you can only half defend a mark, do not give it: the point is to find the gaps, not to get a high score.',
          ],
        },
        {
          heading: 'What should I do about the marks I lost?',
          answer: 'Give each one a short reason, then watch for reasons that keep coming back.',
          body: ['"Forgot to square the bracket", "did not read the question", "did not know the formula", "ran out of time". After one or two papers you will see the same two or three reasons again and again. Those are what to practise.'],
          list: ['Redo the questions where you lost marks a few days later, from a blank page.', 'Write the method out in full when you redo them.'],
        },
        {
          heading: `Can ${n} do the marking for me?`,
          answer: 'It can: you upload your paper, confirm what was read from your handwriting, and each mark is tied to a line of the scheme.',
          body: [
            'You can answer by stylus, by photo of your handwriting, or by typing. If you upload the official scheme we use it and say so; if you do not, the AI writes one and labels the result so you can check it. It is practice feedback, not an official grade.',
            SCOPE_LINE,
          ],
        },
      ],
      faq: [
        { q: 'Is it possible to mark without the official scheme?', a: 'Yes, but compare your result with the official one as soon as you can get it.' },
        { q: 'How often should I mark a full paper?', a: 'Often enough that you can redo the questions where you lost marks before you sit the next paper.' },
        { q: `Will ${n} give me an official grade?`, a: 'No. Real grades are decided by your teacher and the exam board.' },
      ],
      related: ['method-marks-accuracy-marks-explained', 'maths-past-paper-revision-plan', 'can-ai-mark-maths-past-papers'],
    },
    {
      slug: 'method-marks-accuracy-marks-explained',
      name: 'M, A and B marks explained',
      title: `What M1, A1 and B1 mean in a maths mark scheme | ${n}`,
      description: 'Method, accuracy and independent marks explained, plus how follow-through works and how to protect method marks in Cambridge and Edexcel maths papers.',
      h1: 'Reading a maths mark scheme: M, A and B marks',
      answer: 'M marks reward method, A marks reward accurate results and B marks stand on their own. Writing your method down is what keeps your marks safe when an answer goes wrong.',
      published: '2026-12-24',
      updated: '2026-12-28',
      sections: [
        { heading: 'What does an M mark reward?', answer: 'Using a correct method, even if an arithmetic slip follows.', body: ['This is why showing your working matters: a wrong final answer with a clear method can still earn marks.'] },
        { heading: 'What does an A mark reward?', answer: 'A correct, accurate result.', body: ['In most schemes an A mark depends on the M mark before it. If you did not earn the method mark, you usually cannot earn the accuracy mark that follows.'] },
        { heading: 'What does a B mark reward?', answer: 'A correct value or statement that does not depend on a method mark.', body: [] },
        {
          heading: 'How does follow-through work?',
          answer: 'A later mark can still be earned after an earlier mistake, provided you use your own wrong value correctly.',
          body: ['Schemes mark this with a note such as "ft". Read the notes at the top of each scheme: they say how the board applies these rules to that paper, and the idea is shared but the detail can differ between papers.'],
        },
        {
          heading: 'How can I protect my method marks?',
          answer: 'Write the method down, even when you doubt the answer.',
          body: [],
          list: [
            'Write the formula or the first step before you substitute numbers.',
            'Do not cross out working unless you have something better to replace it with.',
            'If you are stuck, write the method you would use. It can earn a mark even without the answer.',
            'Show the line where you get the answer, not only the answer.',
          ],
        },
        {
          heading: `How does ${n} apply these marks?`,
          answer: 'Each mark it gives cites a line of the scheme with a plain reason.',
          body: ['So you can see why a method mark was given and why an accuracy mark was not. The scheme is either the official one you uploaded or an AI-written one, and the result says which. ' + SCOPE_LINE],
        },
      ],
      faq: [
        { q: 'Does losing an M mark cost me the A mark after it?', a: 'Usually, when the A mark depends on it. The notes in the scheme say when it does.' },
        { q: 'Can a bare answer with no working earn marks?', a: 'Sometimes, but often not, so show your method.' },
        { q: 'Do all papers use the marks the same way?', a: 'The idea is shared, but read the notes in the scheme for your own paper.' },
      ],
      related: ['how-to-mark-your-own-maths-past-paper', 'maths-past-paper-revision-plan', 'can-ai-mark-maths-past-papers'],
    },
    {
      slug: 'can-ai-mark-maths-past-papers',
      name: 'Can AI mark maths past papers?',
      title: `Can AI mark a maths past paper? Strengths and limits | ${n}`,
      description: 'A candid look at AI marking for maths past papers: where it saves time, where it makes mistakes, and how to check its marks against the scheme.',
      h1: 'Can AI really mark maths past papers? A candid answer',
      answer: 'An AI can read a maths answer and mark it against a mark scheme, but it can also get things wrong. Check what it read, and compare the result with the official scheme.',
      published: '2026-12-24',
      updated: '2026-12-28',
      sections: [
        {
          heading: 'What is AI marking good at?',
          answer: 'Speed: it marks line by line, and it can do paper after paper without tiring.',
          body: [],
          list: ['You can mark a paper the same evening instead of waiting for a lesson.', 'It marks against a scheme line by line, so you see where the method marks went.'],
        },
        {
          heading: 'What can go wrong?',
          answer: 'It can misread handwriting, misjudge a valid method the scheme does not list, and draft a scheme that differs from the official one.',
          body: ['Cramped working, or a 1 that looks like a 7, are easy to misread. If the AI writes the scheme itself, that scheme may not match the exam board\u2019s.'],
        },
        {
          heading: 'How should I use the results?',
          answer: 'Check what it read, compare with the official scheme, and treat the outcome as practice feedback.',
          body: [],
          list: [
            'Check what it read from your handwriting before it marks anything.',
            'Compare the result with the official mark scheme when you have it.',
            'Look at any answer marked "needs review" yourself.',
            'Remember that your teacher and the exam board decide real grades.',
          ],
        },
        {
          heading: `How does ${n} deal with those risks?`,
          answer: 'You see what was read first, with doubtful parts at the top, and can fix them before anything is marked.',
          body: [
            'Every mark points to a scheme line you can check, and the result says whether the scheme is the official one you uploaded or an AI-written one. We have not published accuracy figures yet, so we do not claim any.',
            SCOPE_LINE,
          ],
        },
      ],
      faq: [
        { q: 'Does AI marking match a teacher?', a: 'It does not replace one. It gives quick practice feedback in between lessons.' },
        { q: 'Will it write answers for me?', a: 'No. It marks the answers you wrote.' },
        { q: 'Is my work used to train AI models?', a: 'The privacy page explains what is sent to the AI and what is not.' },
      ],
      related: ['how-to-mark-your-own-maths-past-paper', 'method-marks-accuracy-marks-explained', 'igcse-a-level-maths-past-papers-marked-online'],
    },
    {
      slug: 'maths-past-paper-revision-plan',
      name: 'A maths past paper revision plan',
      title: `A weekly maths past paper revision routine | ${n}`,
      description: 'How to revise maths with past papers: when to move to full papers, how to review mistakes, and a simple weekly routine that is easy to follow.',
      h1: 'Revising maths with past papers: a weekly routine',
      answer: 'Start with topic practice, then sit one timed paper each week, mark it the same day and keep a list of why you lost marks. Come back to those questions three days later.',
      published: '2026-12-24',
      updated: '2026-12-28',
      sections: [
        { heading: 'When do I move on to full papers?', answer: 'Drill your weak topics first, then switch to full timed papers as the exam approaches.', body: [] },
        { heading: 'What does a good week look like?', answer: 'One timed paper, more as the exam gets close, sat without notes and within the time allowed.', body: ['Mark it the same day against the scheme, line by line, and write the reason next to every lost mark. See our guide on how to mark your own paper.'] },
        {
          heading: 'How do I track my mistakes?',
          answer: 'Sort every lost mark into one of four kinds: careless, concept, method or time.',
          body: ['This shows you what to do next.'],
          list: [
            'Careless errors need a checking habit.',
            'Concept errors need the topic re-learned.',
            'Method errors (you did not know how to start) need worked examples.',
            'Time errors need timed practice.',
          ],
        },
        { heading: 'What about the final week?', answer: 'Reread your mistake list instead of the whole syllabus, and redo the questions that cost you marks, starting from a blank page.', body: [] },
        { heading: `Where does ${n} fit in?`, answer: 'It files your lost marks in a notebook, tagged careless, concept, method or time, so you can practise straight from it.', body: [SCOPE_LINE] },
      ],
      faq: [
        { q: 'How many past papers is enough?', a: 'As many as you can review properly: one reviewed paper is worth more than two rushed ones.' },
        { q: 'Do I need to time myself?', a: 'Yes, from around the middle of your revision.' },
      ],
      related: ['how-to-mark-your-own-maths-past-paper', 'method-marks-accuracy-marks-explained', 'can-ai-mark-maths-past-papers'],
    },
    {
      slug: 'igcse-a-level-maths-past-papers-marked-online',
      name: 'IGCSE, A Level and Edexcel maths past papers marked online',
      title: `IGCSE, A Level and Edexcel maths past papers marked online | ${n}`,
      description: `Get Cambridge IGCSE, AS and A Level and Pearson Edexcel maths past papers marked online against the mark scheme. Other boards can be uploaded too.`,
      h1: 'Getting IGCSE, A Level and Edexcel maths past papers marked online',
      answer: `${n} marks maths past papers for students anywhere. Upload your own Cambridge or Pearson Edexcel paper, answer it, confirm what the AI read, and see each mark explained against the mark scheme.`,
      published: '2026-12-24',
      updated: '2026-12-28',
      sections: [
        {
          heading: 'Why does feedback take so long?',
          answer: 'A past paper only helps once it has been marked against the scheme, and waiting for a teacher or tutor to do that can take days.',
          body: ['Students sitting Cambridge IGCSE, AS and A Level or Pearson Edexcel (including International GCSE and International A Level) maths exams spend most of their revision on past papers. Marking them quickly is what turns practice into progress.'],
        },
        {
          heading: 'Which exams are covered?',
          answer: 'It is built and tested for Cambridge and Pearson Edexcel maths (Pure, Mechanics and Statistics), in English.',
          body: ['You can also upload papers from other boards, such as AQA, OCR, IB or AP. When you do not upload a mark scheme, the AI writes one and the result is labelled "AI-written scheme, check against the official one". We have not measured accuracy outside Cambridge and Edexcel yet.'],
        },
        {
          heading: 'What does it cost?',
          answer: 'Your first paper is free when you sign in with Google. After that, marking uses credits.',
          body: ['The price of each thing is shown before you start, in US dollars. There is no subscription, and credits do not expire. Buying credits on this address is not open yet; the prices page lists what things cost.'],
        },
        { heading: 'Who can see my work?', answer: 'Only you: your papers are private, there are no ads, and photos of your papers are deleted after 90 days.', body: [boardDisclaimer(brand)] },
      ],
      faq: [
        { q: 'Must I have the official mark scheme?', a: 'It helps. If you upload it we use it; if not, the AI drafts one and the result says so.' },
        { q: 'Are Cambridge or Pearson involved?', a: `No. They have no connection with ${n} and do not endorse it.` },
        { q: 'Will my teacher see my work?', a: 'Only if you are doing the work for a school class.' },
      ],
      related: ['can-ai-mark-maths-past-papers', 'how-to-mark-your-own-maths-past-paper', 'maths-past-paper-revision-plan'],
    },
  ];
}
