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

/** Only features that work today are offered to search engines. Add a slug here when notes or video are switched on. */
export const LIVE_FEATURE_SLUGS: readonly string[] = ['past-paper-marking'];

export function featurePages(brand: Brand): FeaturePage[] {
  return [
    {
      slug: 'past-paper-marking',
      demo: 'paper',
      name: 'Past paper marking',
      title: `Cambridge and Edexcel maths past paper marking, line by line | ${brand.name}`,
      description: 'Upload a Cambridge or Edexcel maths past paper, answer by stylus, photo or typing, and see every mark explained against a mark scheme.',
      h1: 'Get your maths past paper marked, line by line',
      intro: 'Upload a paper, answer it the way you like, and see where each mark was gained or lost.',
      sections: [
        { heading: '1. Add your paper', body: ['Upload a Cambridge or Edexcel Maths past paper as photos or a PDF. If you have the official mark scheme, upload that too.'] },
        { heading: '2. Answer it', body: ['Write with a stylus on a tablet, take a photo of your handwritten page, or type. You can mix these from one question to the next.'] },
        { heading: '3. Check what we read', body: [REVIEW_STEP_COPY] },
        {
          heading: '4. See every mark',
          body: [
            'Each mark is tied to a scheme line with a plain reason, so you can see why a method mark was given and why an accuracy mark was not.',
            'If you did not upload an official scheme, the AI writes one and the result is labelled as an AI-written scheme for you to check.',
          ],
        },
        { heading: '5. Practise what you lost', body: ['Save lost marks to your mistake notebook, tagged as careless, concept, method or time, and come back to them before the exam.'] },
        { heading: 'What it cannot do', body: [LIMITS_COPY, 'We have not published accuracy figures yet.', boardDisclaimer(brand)] },
        { heading: 'Your work stays yours', body: [PRIVACY_PROMISE] },
      ],
      faq: [
        { q: 'Which papers can be marked?', a: 'Cambridge and Edexcel Maths past papers.' },
        { q: 'Can I answer in my own handwriting?', a: 'Yes. Use a stylus, or take a photo of the page. You check what was read before it is marked.' },
        { q: 'Is the first paper free?', a: 'Yes, when you sign in with Google. Accounts made with an email and password do not get the free paper.' },
      ],
    },
    {
      slug: 'notes',
      demo: 'notes',
      name: 'Notes with AI',
      title: `Maths revision notes with past paper questions and AI help (coming soon) | ${brand.name}`,
      description: 'Being built: one note for questions from several past papers, your handwriting, your typed notes and an AI that points out mistakes and asks questions.',
      h1: 'One note for your past papers, your handwriting and your questions',
      intro: 'This feature is being built and is not available yet. Here is how it is planned to work.',
      sections: [
        { heading: 'Collect questions from any paper', body: ['Add whole papers or single cropped questions to a note, including questions from different papers on the same topic.'] },
        { heading: 'Write on it your way', body: ['Write by hand with a stylus or type. Your reminders and worked steps sit next to the questions they belong to.'] },
        {
          heading: 'An AI beside the note',
          body: [
            'The AI will be able to read the note and your questions about it. It can point out a mistake, ask you to correct it and ask a question that leads you to the answer.',
            'Checking while you write will be something you switch on, with a credit limit you set. The AI can be wrong, so check what it says.',
          ],
        },
        { heading: 'Credits', body: [DEMOS_HEAD.costNote] },
        { heading: 'Your work stays yours', body: [PRIVACY_PROMISE] },
      ],
      faq: [
        { q: 'Can I use notes today?', a: 'Not yet. Notes are being built. The mistake notebook is the closest thing available now.' },
        { q: 'Will one note hold several papers?', a: 'Yes, that is the plan.' },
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
