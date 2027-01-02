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
  title: `Prices: credits for AI maths past paper marking | ${brand.name}`,
  description: `Credit packs and what marking, videos and questions cost on ${brand.name}. No subscription.`,
});

export default function PricingPage() {
  return (
    <ProsePage
      before={<JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Prices', path: '/pricing' }])} />}
      title="Prices"
      intro="Buy credits once and spend them on what you need. There is no subscription, and credits you buy do not expire, except Exam year pack credits, which last 12 months."
      sections={[
        { heading: 'How it works', body: [
          'Signing in with Google gives you one free paper.',
          'You see the price before you start, with the most it could cost. More than the price is charged only when your work takes far more AI than usual, and never more than that maximum.',
          'If something fails on our side, you are not charged.',
        ] },
      ]}
    >
      <PriceTables />
      <section className="mt-12 max-w-prose" aria-labelledby="h-used-for">
        <h2 id="h-used-for" className="font-serif text-step-2 font-semibold text-ink">What your credits are used for</h2>
        <p className="mt-2 text-step-0 text-ink">
          Ediwell is an online service that marks students&apos; maths past papers. Credits are how you pay for the work it does for you. Nothing is posted to you: everything is in your account as soon as you pay.
        </p>
        <ul className="mt-3 list-disc pl-5 text-step-0 text-ink">
          <li className="mt-1"><strong>Marking your own paper.</strong> Upload photos or a PDF of your answers. We read them, you check what we read, and each line is marked against the mark scheme with a reason for every mark. The price depends on how many marks the paper is worth, as listed above.</li>
          <li className="mt-1"><strong>Paper bundles.</strong> A bundle is a ready-made set of past papers. Buying a paper from a bundle with credits includes two marking attempts; a further attempt has its own price.</li>
          <li className="mt-1"><strong>Videos and notes.</strong> Short videos that explain where you lost marks or work through a question, and notes with questions about your own work, each with the price shown above.</li>
          <li className="mt-1"><strong>Free.</strong> Reading your questions from a photo costs nothing, and your first paper is free when you sign in with Google.</li>
        </ul>
      </section>
      <section className="mt-8 max-w-prose" aria-labelledby="h-paying">
        <h2 id="h-paying" className="font-serif text-step-2 font-semibold text-ink">Paying, and what happens next</h2>
        <ul className="mt-3 list-disc pl-5 text-step-0 text-ink">
          <li className="mt-1">You pay by card on PayHere&apos;s secure page. Your card details go to PayHere and never reach Ediwell.</li>
          <li className="mt-1">Prices are in US dollars. Your bank may show the amount in your own currency.</li>
          <li className="mt-1">The credits are added to your account straight after the payment is confirmed.</li>
          <li className="mt-1">Credits you buy do not expire, except Exam year pack credits, which last 12 months. There is no subscription and nothing renews by itself.</li>
          <li className="mt-1">If something fails on our side, the credits for that work are returned. Our <Link href="/refunds" className="v2-focus font-semibold text-accent underline">refund and cancellation policy</Link> explains the rest, and you can write to <a href={`mailto:${brand.supportEmail}`} className="v2-focus font-semibold text-accent underline">{brand.supportEmail}</a> with any question.</li>
        </ul>
      </section>
    </ProsePage>
  );
}
