import type { Metadata } from 'next';
import Link from 'next/link';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import ProsePage from '@/components/v2/ProsePage';
import PriceTables from '@/components/pricing/PriceTables';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/pricing',
  title: `Prices | ${brand.name}`,
  description: `Credit packs and what marking, videos and questions cost on ${brand.name}. No subscription; credits do not expire.`,
});

export default function PricingPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Prices', path: '/pricing' }])} />}
      title="Prices"
      intro="Buy credits once and spend them on what you need. There is no subscription, and credits you buy do not expire."
      sections={[
        { heading: 'How it works', body: [
          'Signing in with Google gives you one free paper.',
          'You see the price before you start, with the most it could cost. More than the price is charged only when your work takes far more AI than usual, and never more than that maximum.',
          'If something fails on our side, you are not charged.',
        ] },
      ]}
    >
      <PriceTables />
      <p className="mt-8 text-step-0">
        <Link href="/refunds" className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">Refund and cancellation policy</Link>
      </p>
    </ProsePage>
  );
}
