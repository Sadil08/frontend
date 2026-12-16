import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { LIMITS_COPY, boardDisclaimer } from '@/content/marketing';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import ProsePage from '@/components/v2/ProsePage';
import { Callout } from '@/ui/v2/Callout';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/terms',
  title: `Terms of use in plain English | ${brand.name}`,
  description: `The ground rules for using ${brand.name}: practice feedback, not official grades; your work stays yours.`,
});

/** Short, plain-English terms that restate what the product does and does not promise. A lawyer-reviewed text is a NEEDS_USER item. */
export default function TermsPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Terms', path: '/terms' }])} />}
      title="Terms of use"
      intro={`These are the ground rules for using ${brand.name}, written to be read.`}
      sections={[
        { heading: 'What the service is', body: [`${brand.name} marks papers you upload and explains the marks against a mark scheme. ${LIMITS_COPY}`] },
        { heading: 'Your work', body: ['Your papers and answers are yours. You give us permission to use them to mark your work and show you the result. Only upload papers and photos you are happy for us to process.'] },
        { heading: 'Mark schemes and exam papers', body: ['Upload papers and schemes you are allowed to use for your own study. Do not upload material you do not have the right to share. We do not host or republish exam papers or mark schemes.'] },
        { heading: 'Credits and prices', body: ['Your first paper is free when you sign in with Google. Marking uses paper credits, and we show the cost before you confirm. If marking fails, the credit is returned. If you start marking and do not confirm what we read within 7 days, what was already used on reading your answers is not returned. Paid plans are not live yet; we will show prices before you pay and never renew silently.'] },
        { heading: 'Using the service fairly', body: ['Do not try to break, overload or misuse the service, and do not use someone else’s account. We may limit or stop accounts that do.'] },
        { heading: 'Not an official body', body: [boardDisclaimer(brand)] },
        { heading: 'Contact', body: [`${brand.supportEmail}.`] },
      ]}
    >
      <div className="mt-8 max-w-prose">
        <Callout tone="info" title="A plain-English summary">
          A fuller legal text, reviewed by a lawyer, will replace this page before payments go live.
        </Callout>
      </div>
    </ProsePage>
  );
}
