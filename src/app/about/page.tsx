import type { Metadata } from 'next';
import { companyLine, DEFAULT_BRAND } from '@/config/brandDefaults';
import { LIMITS_COPY, PRIVACY_PROMISE, REVIEW_STEP_COPY } from '@/content/marketing';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import ProsePage from '@/components/v2/ProsePage';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/about',
  title: `About ${brand.name}: marking your own maths paper, line by line | ${brand.name}`,
  description: `What ${brand.name} is, how it marks a maths past paper against a scheme line by line, and what it cannot do. Built by BlackSeed Venture Lab for students worldwide.`,
});

/** About: only what is true and checkable today. No founding story, user counts or results are claimed. */
export default function AboutPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'About', path: '/about' }])} />}
      title={`About ${brand.name}`}
      intro={`${brand.name} marks your own maths past paper the way an examiner does: line by line, against a mark scheme, so you can see where the marks went.`}
      sections={[
        {
          heading: 'What it does',
          body: [
            'You upload a Cambridge or Edexcel Maths past paper as photos or a PDF, answer it by stylus, photo of your handwriting or typing, and get each mark explained against a scheme line.',
            'Lost marks can be saved to a notebook, tagged as careless, concept, method or time, so you know what is worth practising.',
          ],
        },
        { heading: 'You check what we read first', body: [REVIEW_STEP_COPY] },
        {
          heading: 'Honest labels',
          body: [
            'Every result says which scheme it was marked against. If you upload the official scheme we label it "official scheme (uploaded)". If not, the AI writes one and the result is labelled "AI-written scheme, check against the official one".',
          ],
        },
        { heading: 'What it cannot do', body: [LIMITS_COPY, 'We have not published accuracy figures yet, and we will not claim any until we have measured them.'] },
        { heading: 'Your data', body: [PRIVACY_PROMISE] },
        {
          heading: 'Who builds it',
          body: [
            `${brand.name} is built by Sadil Ephraims, founder, an undergraduate computer science and engineering student at the University of Moratuwa, Sri Lanka.`,
            `It is run by ${companyLine}.`,
          ],
        },
        {
          heading: 'Not affiliated with exam boards',
          body: [`Cambridge and Pearson Edexcel are not involved with ${brand.name} and do not endorse it.`],
        },
        {
          heading: 'Contact',
          body: [`Write to ${brand.supportEmail}.`],
        },
      ]}
    />
  );
}
