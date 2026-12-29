/**
 * One page per feature, for readers and search engines. Say only what is true: a feature that is not built
 * is written in the future tense and labelled "Coming soon" on its page, its title and its description.
 */
import type { Brand } from '@/config/brandDefaults';
import { boardDisclaimer, DEMOS_HEAD, LIMITS_COPY, PRIVACY_PROMISE, REVIEW_STEP_COPY, type Faq } from './marketing';
import type { DemoId } from '@/components/v2/landing/DemoCard';

export interface FeaturePage {
  slug: string;
  demo: DemoId;
  name: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  sections: Array<{ heading: string; body: string[] }>;
  faq: Faq[];
}

export const FEATURE_SLUGS = ['past-paper-marking', 'notes', 'ai-video-explanations'] as const;

/** Only features that work today are offered to search engines. Add a slug here when video is ready. */
export const LIVE_FEATURE_SLUGS: readonly string[] = ['past-paper-marking', 'notes'];

export function featurePages(brand: Brand): FeaturePage[] {
  return [
    {
      slug: 'past-paper-marking',
      demo: 'paper',
      name: 'Past paper marking',
      title: `Cambridge and Edexcel maths past paper marking with reasons | ${brand.name}`,
      description: 'Upload a Cambridge or Edexcel maths past paper, answer with a stylus, a photo or typing, and read why each mark was given or lost against the scheme.',
      h1: 'Maths past paper marking that explains every mark',
      intro: 'Bring a paper, answer it your way, and see where each mark was won or lost and why.',
      sections: [
        { heading: '1. Upload the paper', body: ['Add a Cambridge or Edexcel Maths past paper as photos or a PDF. If you have the official mark scheme, add that as well.'] },
        { heading: '2. Write your answers', body: ['Use a stylus on a tablet, photograph your handwritten page, or type. You can switch between these from question to question.'] },
        { heading: '3. Confirm what was read', body: [REVIEW_STEP_COPY] },
        {
          heading: '4. Read each mark',
          body: [
            'Every mark cites a scheme line and gives a plain reason, so you can tell why a method mark was awarded and an accuracy mark was not.',
            'Without an official scheme the AI drafts one, and the result is labelled as an AI-written scheme so you know to check it.',
          ],
        },
        { heading: '5. Practise the lost marks', body: ['Lost marks go into your mistake notebook, tagged careless, concept, method or time, ready to revisit before the exam.'] },
        { heading: 'What it cannot do', body: [LIMITS_COPY, 'We have not published accuracy figures yet.', boardDisclaimer(brand)] },
        { heading: 'Your work stays yours', body: [PRIVACY_PROMISE] },
      ],
      faq: [
        { q: 'Which papers can be marked?', a: 'Cambridge and Edexcel Maths past papers.' },
        { q: 'Can I answer in my own handwriting?', a: 'Yes, with a stylus or a photo of the page. You confirm what was read before it is marked.' },
        { q: 'Is the first paper free?', a: 'Yes, when you sign in with Google. Accounts made with an email and password do not get the free paper.' },
      ],
    },
    {
      slug: 'notes',
      demo: 'notes',
      name: 'Notes with AI',
      title: `Maths revision notes with past paper questions and AI help | ${brand.name}`,
      description: 'Keep questions, your handwriting and your typed notes in one notepad, and ask the AI to check a page and point out mistakes.',
      h1: 'One note for your past papers, your handwriting and your questions',
      intro: 'Make a notepad, add pages, and work on them by hand or by typing.',
      sections: [
        { heading: 'Collect your questions', body: ['Start a page with a question from a paper you uploaded, a pasted question, a photo of a printed one, or nothing at all.'] },
        { heading: 'Write on it your way', body: ['Write with a stylus, finger or mouse, or type, including maths. You can print a notepad or save it as a PDF.'] },
        {
          heading: 'An AI beside the note',
          body: [
            'Ask the AI to check a page or ask it a question about your note. It can point out a mistake, say why and ask a follow-up question.',
            'The AI can be wrong, so check what it says. It cannot give or change marks.',
          ],
        },
        { heading: 'Credits', body: ['Typing and handwriting are free. AI help uses credits, and you see the price before you start.'] },
        { heading: 'Your work stays yours', body: [PRIVACY_PROMISE] },
      ],
      faq: [
        { q: 'Can I use notes today?', a: 'Yes. Sign in as a student and open Notes.' },
        { q: 'Will one note hold several papers?', a: 'Yes. Each page can have a question from a different paper.' },
      ],
    },
    {
      slug: 'ai-video-explanations',
      demo: 'video',
      name: 'AI video explanations',
      title: `AI video explanations for maths past paper questions (coming soon) | ${brand.name}`,
      description: 'Being built: a narrated, drawn explanation of a past paper question, made from your own answer or your notes.',
      h1: 'Hear and see an explanation of your own mistake',
      intro: 'This feature is being built and is not available yet. Here is how it is planned to work.',
      sections: [
        { heading: 'You choose what it uses', body: ['Include one question with your answer, or a whole note with its chat. You will see the credit estimate before anything is made.'] },
        { heading: 'Drawn and spoken', body: ['Graphs and working are drawn step by step while a computer voice explains them, with the words shown on screen.'] },
        { heading: 'Watch it again', body: ['The explanation stays with your note or paper, so you can replay it while revising.'] },
        { heading: 'Check it', body: ['Explanations are written by AI and can be wrong. Compare them with the mark scheme.'] },
        { heading: 'Credits', body: [DEMOS_HEAD.costNote] },
      ],
      faq: [
        { q: 'Can I make a video today?', a: 'Not yet. AI video explanations are being built.' },
        { q: 'What will it cost?', a: 'Credits, depending on how much you include. The estimate is shown before you start.' },
      ],
    },
  ];
}
