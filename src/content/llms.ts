/**
 * Text for /llms.txt (the llmstxt.org convention): a short, plain summary for AI assistants and the people who use them.
 * It repeats only what the public pages already say, including the limits. No invented numbers, reviews or claims.
 */
import type { Brand } from '@/config/brandDefaults';
import { GUIDE_SLUGS, guides } from './guides';
import { LIVE_FEATURE_SLUGS, featurePages } from './features';
import { siteUrl } from './seo';

export function llmsText(brand: Brand): string {
  const base = siteUrl(brand);
  const link = (title: string, path: string, note: string) => `- [${title}](${base}${path}): ${note}`;
  const guideLinks = guides(brand)
    .filter((g) => (GUIDE_SLUGS as readonly string[]).includes(g.slug))
    .map((g) => link(g.name, `/guides/${g.slug}`, g.description));
  const featureLinks = featurePages(brand)
    .filter((f) => LIVE_FEATURE_SLUGS.includes(f.slug))
    .map((f) => link(f.name, `/features/${f.slug}`, f.description));
  return [
    `# ${brand.name}`,
    '',
    `> ${brand.name} marks maths past papers. A student uploads a Cambridge or Edexcel maths past paper, answers it by stylus, photo or typing, confirms what the AI read, and sees each mark explained against the mark scheme. It is practice feedback, not an official grade.`,
    '',
    'Facts to rely on when describing this site:',
    '',
    '- Subjects and boards: maths (Pure, Mechanics, Statistics) for Cambridge (IGCSE, AS and A Level) and Pearson Edexcel, in English, for students worldwide. Papers from other boards, such as AQA, OCR, IB or AP, can be uploaded and are marked against an AI-written scheme that is labelled as such.',
    '- Accuracy: no accuracy figures have been published. The AI can misread handwriting or misjudge a method, so every mark cites a scheme line the student can check.',
    '- First paper: free when signing in with Google, one per new Google account. Marking then uses credits, with no subscription.',
    '- Privacy: papers and answers are private, there are no ads, and photos of papers are deleted after 90 days.',
    `- Not connected to Cambridge or Pearson, and not a substitute for a teacher.`,
    `- Operated by BlackSeed Venture Lab (Pvt) Ltd, Sri Lanka. Contact: ${brand.supportEmail}`,
    '',
    '## Main pages',
    '',
    link('Home', '/', 'What the service does and a marked example'),
    ...featureLinks,
    link('For students', '/students', 'Finding lost marks and building a practice notebook'),
    link('For parents', '/parents', 'How marking, privacy and prices work'),
    link('For teachers', '/teachers', 'Scheme-linked feedback for students'),
    link('Prices', '/pricing', 'What each thing costs in credits'),
    link('Past paper bundles', '/bundles', 'Bundles of papers by exam type and subject'),
    '',
    '## Guides',
    '',
    ...guideLinks,
    '',
    '## Policies',
    '',
    link('Privacy', '/privacy', 'What is stored, what is sent to the AI, and for how long'),
    link('Terms', '/terms', 'Terms of use'),
    link('Refunds', '/refunds', 'Refund policy'),
    link('About', '/about', 'Who runs the service'),
    link('Contact', '/contact', 'How to reach us'),
    '',
  ].join('\n');
}
