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
  'cambridge-edexcel-maths-past-papers-sri-lanka',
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
      title: `How to mark your own maths past paper, step by step | ${n}`,
      description: 'Learn how to mark a maths past paper against the mark scheme, line by line, so you see exactly where you lost marks and what to fix.',
      h1: 'How to mark your own maths past paper, step by step',
      answer: 'Use the mark scheme for the exact paper, go line by line, tick each mark your working earns, and write one reason beside every mark you lose. Then practise the reasons, not just the paper.',
      published: '2026-12-24',
      updated: '2026-12-24',
      sections: [
        {
          heading: 'Which mark scheme should I use?',
          answer: 'The one for the exact paper you sat.',
          body: ['Papers and schemes come in pairs, and the numbers in a scheme only make sense next to their own paper. If you do not have the official one, treat any scheme you find as a guide, and check your result against the official one when you can.'],
        },
        {
          heading: 'How do I mark line by line?',
          answer: 'Tick each line of your working that earns a mark, and write the mark beside it, for example M1 or A1.',
          body: [
            'A scheme does not only ask whether the final answer is right. It gives marks for the method and for the accuracy of the result, so mark your working, not just your answer. Use a pen colour you do not otherwise use, so you can see later what you added.',
            'Mark honestly. If you can only half defend a mark, do not give it: the point is to find the gaps, not to get a high score.',
          ],
        },
        {
          heading: 'What do I do with the marks I lost?',
          answer: 'Write one short reason for each, and look for the reasons that repeat.',
          body: ['"Forgot to square the bracket", "did not read the question", "did not know the formula", "ran out of time". After one or two papers you will see the same two or three reasons again and again. Those are what to practise.'],
          list: ['Redo the questions where you lost marks a few days later, from a blank page.', 'Write the method out in full when you redo them.'],
        },
        {
          heading: `How does ${n} help with this?`,
          answer: 'You upload your own paper, answer it, check what we read from your handwriting, and see each mark tied to a line of the scheme.',
          body: [
            'You can answer by stylus, by photo of your handwriting, or by typing. If you upload the official scheme we use it and say so; if you do not, the AI writes one and labels the result so you can check it. It is practice feedback, not an official grade.',
            SCOPE_LINE,
          ],
        },
      ],
      faq: [
        { q: 'Can I mark a paper without the official mark scheme?', a: 'Yes, but check your result against the official one when you can.' },
        { q: 'How often should I mark a full paper?', a: 'Often enough that you redo the lost-mark questions before sitting the next one.' },
        { q: `Does ${n} give an official grade?`, a: 'No. Your teacher and the exam board decide real grades.' },
      ],
      related: ['method-marks-accuracy-marks-explained', 'maths-past-paper-revision-plan', 'can-ai-mark-maths-past-papers'],
    },
    {
      slug: 'method-marks-accuracy-marks-explained',
      name: 'M, A and B marks explained',
      title: `M, A and B marks explained: how maths mark schemes work | ${n}`,
      description: 'What M1, A1 and B1 mean in a maths mark scheme, how follow-through works, and how to stop losing method marks in Cambridge and Edexcel papers.',
      h1: 'M marks, A marks and B marks in a maths mark scheme',
      answer: 'M marks are for method, A marks are for accurate results, and B marks are independent marks. Showing your method is what protects your marks when an answer goes wrong.',
      published: '2026-12-24',
      updated: '2026-12-24',
      sections: [
        { heading: 'What is an M mark?', answer: 'A mark for using a correct method, even if you make an arithmetic slip.', body: ['This is why showing your working matters: a wrong final answer with a clear method can still earn marks.'] },
        { heading: 'What is an A mark?', answer: 'A mark for a correct result.', body: ['In most schemes an A mark depends on the M mark before it. If you did not earn the method mark, you usually cannot earn the accuracy mark that follows.'] },
        { heading: 'What is a B mark?', answer: 'An independent mark, for example for a correct value or statement that does not depend on a method mark.', body: [] },
        {
          heading: 'What does follow-through mean?',
          answer: 'A later mark can sometimes be given even if an earlier answer was wrong, as long as you used your own wrong value correctly.',
          body: ['Schemes mark this with a note such as "ft". Read the notes at the top of each scheme: they say how the board applies these rules to that paper, and the idea is shared but the detail can differ between papers.'],
        },
        {
          heading: 'How do I stop losing method marks?',
          answer: 'Write the method down, even when you are not sure of the answer.',
          body: [],
          list: [
            'Write the formula or the first step before you substitute numbers.',
            'Do not cross out working unless you have something better to replace it with.',
            'If you are stuck, write the method you would use. It can earn a mark even without the answer.',
            'Show the line where you get the answer, not only the answer.',
          ],
        },
        {
          heading: `How does ${n} show this?`,
          answer: 'Each mark it gives points to a line of the scheme with a plain reason.',
          body: ['So you can see why a method mark was given and why an accuracy mark was not. The scheme is either the official one you uploaded or an AI-written one, and the result says which. ' + SCOPE_LINE],
        },
      ],
      faq: [
        { q: 'Do I lose A marks if I lose the M mark?', a: 'Usually yes, when the A mark depends on it. The notes on the scheme say so.' },
        { q: 'Is an answer with no working worth anything?', a: 'Sometimes, but often not. Show your method.' },
        { q: 'Is this the same on every paper?', a: 'The idea is shared. Always read the notes on the scheme for your paper.' },
      ],
      related: ['how-to-mark-your-own-maths-past-paper', 'maths-past-paper-revision-plan', 'can-ai-mark-maths-past-papers'],
    },
    {
      slug: 'can-ai-mark-maths-past-papers',
      name: 'Can AI mark maths past papers?',
      title: `Can AI mark maths past papers? What it can and cannot do | ${n}`,
      description: 'An honest look at AI marking for maths past papers: where it helps, where it can be wrong, and how to check it against the mark scheme.',
      h1: 'Can AI mark maths past papers? An honest answer',
      answer: 'Yes, an AI can read a maths answer and mark it against a mark scheme. It can also be wrong, so you should check what it read and compare the result with the official scheme.',
      published: '2026-12-24',
      updated: '2026-12-24',
      sections: [
        {
          heading: 'Where does AI marking help?',
          answer: 'It is fast, it marks line by line, and it can mark paper after paper without getting tired.',
          body: [],
          list: ['You can mark a paper the same evening instead of waiting for a lesson.', 'It marks against a scheme line by line, so you see where the method marks went.'],
        },
        {
          heading: 'Where can it be wrong?',
          answer: 'It can misread handwriting, misjudge a valid method the scheme does not list, and write a scheme that differs from the official one.',
          body: ['Cramped working, or a 1 that looks like a 7, are easy to misread. If the AI writes the scheme itself, that scheme may not match the exam board\u2019s.'],
        },
        {
          heading: 'How do I use AI marking safely?',
          answer: 'Check what it read, compare with the official scheme, and treat the result as practice feedback.',
          body: [],
          list: [
            'Check what it read from your handwriting before it marks anything.',
            'Compare the result with the official mark scheme when you have it.',
            'Look at any answer marked "needs review" yourself.',
            'Remember that your teacher and the exam board decide real grades.',
          ],
        },
        {
          heading: `What does ${n} do about the risks?`,
          answer: 'You see what we read first, with doubtful parts at the top, and can fix them before anything is marked.',
          body: [
            'Every mark points to a scheme line you can check, and the result says whether the scheme is the official one you uploaded or an AI-written one. We have not published accuracy figures yet, so we do not claim any.',
            SCOPE_LINE,
          ],
        },
      ],
      faq: [
        { q: 'Is AI marking as good as a teacher?', a: 'It is not a replacement. It gives fast practice feedback between lessons.' },
        { q: 'Does it write my answers?', a: 'No. It marks yours.' },
        { q: 'Is my work used to train AI?', a: 'See the privacy page for exactly what is sent to the AI and what is not.' },
      ],
      related: ['how-to-mark-your-own-maths-past-paper', 'method-marks-accuracy-marks-explained', 'cambridge-edexcel-maths-past-papers-sri-lanka'],
    },
    {
      slug: 'maths-past-paper-revision-plan',
      name: 'A maths past paper revision plan',
      title: `A simple maths past paper revision plan that works | ${n}`,
      description: 'How to use past papers for maths revision: when to start, how to review mistakes, and a simple weekly routine you can follow.',
      h1: 'A simple way to use maths past papers for revision',
      answer: 'Practise topics first, then sit one timed paper a week, mark it the same day, and keep a list of why you lost marks. Revisit those questions after three days.',
      published: '2026-12-24',
      updated: '2026-12-24',
      sections: [
        { heading: 'When should I start whole papers?', answer: 'Practise topics you find hard first, then move to whole timed papers as the exam gets closer.', body: [] },
        { heading: 'What is a good weekly routine?', answer: 'One timed paper a week, more near the exam, sat without notes in the time allowed.', body: ['Mark it the same day against the scheme, line by line, and write the reason next to every lost mark. See our guide on how to mark your own paper.'] },
        {
          heading: 'How do I keep a mistake list?',
          answer: 'Sort lost marks into four kinds: careless, concept, method and time.',
          body: ['This shows you what to do next.'],
          list: [
            'Careless errors need a checking habit.',
            'Concept errors need the topic re-learned.',
            'Method errors (you did not know how to start) need worked examples.',
            'Time errors need timed practice.',
          ],
        },
        { heading: 'What should I do in the last week?', answer: 'Reread your mistake list, not the whole syllabus, and redo the questions you lost marks on, from a blank page.', body: [] },
        { heading: `How does ${n} help?`, answer: 'It saves lost marks into a notebook, tagged careless, concept, method or time, so you can practise from them.', body: [SCOPE_LINE] },
      ],
      faq: [
        { q: 'How many past papers should I do?', a: 'As many as you can review properly. A reviewed paper is worth more than two rushed ones.' },
        { q: 'Should I time myself?', a: 'Yes, from the middle of your revision onwards.' },
      ],
      related: ['how-to-mark-your-own-maths-past-paper', 'method-marks-accuracy-marks-explained', 'can-ai-mark-maths-past-papers'],
    },
    {
      slug: 'cambridge-edexcel-maths-past-papers-sri-lanka',
      name: 'Cambridge and Edexcel maths past papers in Sri Lanka',
      title: `Cambridge and Edexcel maths past paper marking for Sri Lanka | ${n}`,
      description: `${n} marks Cambridge and Edexcel maths past papers for students in Sri Lanka. Other papers can be uploaded too, with an AI-written scheme.`,
      h1: 'Marking Cambridge and Edexcel maths past papers, from Sri Lanka',
      answer: `${n} is made in Sri Lanka. You upload your own Cambridge or Edexcel maths past paper, answer it, check what the AI read, and see each mark explained against the mark scheme.`,
      published: '2026-12-24',
      updated: '2026-12-24',
      sections: [
        {
          heading: 'Why is feedback the hard part?',
          answer: 'A past paper is only useful once it has been marked against the scheme, and that can take days.',
          body: [`Many students in Sri Lanka sit Cambridge or Edexcel maths exams, and most revision time goes on past papers. ${n} is made by BlackSeed Venture Lab (Pvt) Ltd, a company registered in Sri Lanka.`],
        },
        {
          heading: 'Which papers does it mark?',
          answer: 'Built and tested for Cambridge and Edexcel maths (Pure, Mechanics and Statistics), in English.',
          body: ['You can also upload other papers, including O/L and A/L papers. When you do not upload a mark scheme, the AI writes one and the result is labelled "AI-written scheme, check against the official one". We have not measured accuracy for other exams yet.'],
        },
        {
          heading: 'What does it cost?',
          answer: 'Your first paper is free when you sign in with Google. After that you buy credits, from $3.',
          body: ['The price of each thing is shown before you start. There is no subscription, and credits do not expire. See the prices page.'],
        },
        { heading: 'Is my work private?', answer: 'Yes: your papers are private, there are no ads, and photos of your papers are deleted after 90 days.', body: [boardDisclaimer(brand)] },
      ],
      faq: [
        { q: 'Do I need the official mark scheme?', a: 'It helps. If you upload it we use it; otherwise the AI writes one and the result says so.' },
        { q: 'Is it affiliated with Cambridge or Pearson?', a: `No. They are not involved and do not endorse ${n}.` },
        { q: 'Can my teacher see my work?', a: 'Only if you do the work for a school class.' },
      ],
      related: ['can-ai-mark-maths-past-papers', 'how-to-mark-your-own-maths-past-paper', 'maths-past-paper-revision-plan'],
    },
  ];
}
