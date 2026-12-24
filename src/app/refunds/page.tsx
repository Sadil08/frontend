import type { Metadata } from 'next';
import Link from 'next/link';
import { DEFAULT_BRAND, companyLine } from '@/config/brandDefaults';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import ProsePage from '@/components/v2/ProsePage';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/refunds',
  title: `Refund and cancellation policy | ${brand.name}`,
  description: `When money paid to ${brand.name} is returned, and how to ask for a refund.`,
});

export default function RefundsPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Refunds', path: '/refunds' }])} />}
      title="Refund and cancellation policy"
      intro="Last updated 16 December 2026."
      sections={[
        { heading: 'What you can buy', body: [`${brand.name} sells digital services only. Money buys credit packs, and credits pay for marking, AI features, paper bundles and extra attempts. Nothing is posted to you. Credits appear in your account once the payment is confirmed. The price and currency are shown before you pay.`] },
        { heading: 'What credits are', body: [`Credits are prepaid units for using ${brand.name}. They work only inside ${brand.name}, are not money, and cannot be transferred to another account or exchanged for cash, except as a refund under this policy.`] },
        { heading: 'When you get your money back', body: [
          'Within 14 days of buying a credit pack, you can ask for a full refund of credits you have not used.',
          'Within 14 days of getting a bundle with credits, if you have not started any paper in it, we can return those credits to your account.',
          'If only some credits from a purchase are used, the unused part is refunded at the price you paid for it.',
          'If you are charged twice, or pay and do not receive what you bought, you get the extra or missing amount back.',
          'Credits you have used are not refunded, nor is a bundle in which you have started a paper. After 14 days there is no refund. In both cases, any right the law gives you still applies.',
        ] },
        { heading: 'When the service fails', body: ['If marking or another AI feature fails, the credits held for it go back to your account automatically. If you start marking and do not confirm what we read within 7 days, what was already used on reading your answers is not returned.'] },
        { heading: 'Free and trial credits', body: ['Credits given free have no cash value and are not refunded.'] },
        { heading: 'Cancellation', body: ['There are no subscriptions and nothing renews by itself, so there is nothing to cancel. You can stop using the service at any time.'] },
        { heading: 'How to ask', body: [`Email ${brand.supportEmail} from the address on your account, with the date and the order number. We reply within 3 business days. An approved refund is sent to the way you paid within 14 business days; your bank may take longer to show it.`] },
        { heading: 'Under 18', body: ['You need your parent or guardian’s permission to pay. A parent or guardian can ask for a refund of a payment made without that permission.'] },
        { heading: 'Who you are paying', body: [companyLine + '.'] },
      ]}
    >
      <p className="mt-8 text-step-0">
        <Link href="/contact" className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">Contact us</Link>
      </p>
    </ProsePage>
  );
}
