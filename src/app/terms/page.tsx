import type { Metadata } from 'next';
import { DEFAULT_BRAND, companyLine } from '@/config/brandDefaults';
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
        { heading: 'Who we are', body: [`${brand.name} is run by ${companyLine}. Using it means you accept these terms. Last updated 31 December 2026.`] },
        { heading: 'What the service is', body: [`${brand.name} marks papers you upload and explains the marks against a mark scheme. ${LIMITS_COPY}`] },
        { heading: 'Your work', body: ['Your papers and answers are yours. You give us permission to use them to mark your work and show you the result. Only upload papers and photos you are happy for us to process.'] },
        { heading: 'Mark schemes and exam papers', body: ['Upload papers and schemes you are allowed to use for your own study. Do not upload material you do not have the right to share. We do not host or republish exam papers or mark schemes.'] },
        { heading: 'Questions and answers', body: ['Anyone can read questions, answers and comments, so what you post there is public under your nickname. Post only what you wrote or may share; do not copy whole exam papers. Never include anyone’s name, school, phone number, email address or other personal details, also in photos. Be kind: no abuse, adverts or links. We may hide or delete any post and limit accounts. You can delete your own posts; deleting a question also deletes the answers under it. You let us show your posts on the service for as long as they are there.'] },
        { heading: 'Credits and prices', body: ['Your first paper is free when you sign in with Google. After that, marking and AI features use credits you buy; each has a listed price, shown before you start with the most it could cost. If marking fails, nothing is charged. If you start marking and do not confirm what we read within 7 days, what was already used on reading your answers is not returned. Prices are listed at /pricing. Credits you buy do not expire, except Exam year pack credits, which last 12 months from payment; what is left of them then is removed and not refunded. Nothing renews by itself.'] },
        { heading: 'Paying and refunds', body: ['Payments are taken on the secure page of our payment provider, PayHere; we do not see or keep your card number. What you buy is digital and is added to your account when the payment is confirmed. Credits are for use inside the service only and are not money. Our refund and cancellation policy, at /refunds, is part of these terms.'] },
        { heading: 'Orders and price changes', body: ['We may change prices; the price shown when you pay is the one that applies to that purchase. We may refuse or cancel an order if a price was shown wrongly by mistake or we suspect fraud, and then we return what you paid.'] },
        { heading: 'Your account', body: ['Give true details when you sign up, including your birth month and year, and keep your password to yourself. Under 18 you need a parent or guardian’s permission to use the service and to pay; below the age your country sets, we ask them to confirm by email.'] },
        { heading: 'AI and accuracy', body: ['Marking, reading and chat are done with AI and can be wrong. Treat marks as practice feedback and check anything important. AI features may be paused at times; you are not charged for work that does not run.'] },
        { heading: 'If something goes wrong', body: ['We work to keep the service running but cannot promise it never stops. As far as the law allows, what we owe you for a problem with the service is limited to what you paid us in the 12 months before it. These terms follow the law of Sri Lanka.'] },
        { heading: 'Using the service fairly', body: ['Do not try to break, overload or misuse the service, and do not use someone else’s account. We may limit or stop accounts that do.'] },
        { heading: 'Not an official body', body: [boardDisclaimer(brand)] },
        { heading: 'Our content', body: [`The ${brand.name} name, website and software belong to us or our licensors. Do not copy, resell or redistribute them without our written permission. Your own papers, answers and notes stay yours.`] },
        { heading: 'Changes to these terms', body: ['We may update these terms, and the date at the top shows when we last did. A change does not take away what you have already paid for.'] },
        { heading: 'Contact', body: [`${brand.supportEmail}. See also the contact page, at /contact.`] },
      ]}
    >
      <div className="mt-8 max-w-prose">
        <Callout tone="info" title="A plain-English summary">
          These terms are written in plain English on purpose.
        </Callout>
      </div>
    </ProsePage>
  );
}
