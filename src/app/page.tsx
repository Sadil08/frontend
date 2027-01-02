import Link from 'next/link';
import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { HERO_A, LIMITS_COPY, landingFaq } from '@/content/marketing';
import { LESSONS } from '@/content/lessons';
import { applicationLd, faqLd, organizationLd, pageMetadata, websiteLd } from '@/content/seo';
import { ButtonLink } from '@/ui/v2/Button';
import '@/components/v2/landing/hero3d.css';
import FaqList from '@/components/v2/FaqList';
import JsonLd from '@/components/v2/JsonLd';
import PublicShell from '@/components/v2/PublicShell';
import MarkedExample from '@/components/v2/landing/MarkedExample';
import StickyCta from '@/components/v2/landing/StickyCta';
import ExamStrip from '@/components/home/ExamStrip';
import RedPenHero from '@/components/home/RedPenHero';
import WatchItWork from '@/components/home/WatchItWork';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/',
  title: `Past paper marking, handwritten or typed | ${brand.name}`,
  description: 'Your Cambridge or Edexcel maths past paper marked line by line, handwritten or typed, with every lost mark explained. Sign in with Google for a free first paper.',
});

const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';
const H2 = 'font-serif text-step-3 font-bold text-ink';
const INLINE = 'v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2';

export default function LandingPage() {
  const faqs = landingFaq(brand);
  return (
    <PublicShell>
      <JsonLd data={organizationLd(brand)} />
      <JsonLd data={websiteLd(brand)} />
      <JsonLd data={applicationLd(brand)} />
      <JsonLd data={faqLd(faqs)} />

      <div className={`${WRAP} py-5 md:py-8`}>
        <ExamStrip />
        <RedPenHero />
      </div>

      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="work-h">
        <h2 id="work-h" className={H2}>Watch it work</h2>
        <WatchItWork />
      </section>

      <section id="example" className={`${WRAP} scroll-mt-4 py-8 md:py-12`} aria-labelledby="proof-h">
        <h2 id="proof-h" className={H2}>Every mark comes with the reason</h2>
        <p className="mt-2 max-w-prose text-step-0 text-ink-soft">Where it went wrong, and what to do next time.</p>
        <div className="mt-6">
          <MarkedExample />
        </div>
        <p className="mt-3 max-w-prose text-step--1 text-ink-soft">
          {LIMITS_COPY} <Link href="/privacy" className="v2-focus font-semibold text-accent underline" data-inline-link>How we look after your work</Link>
        </p>
      </section>

      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="lessons-h">
        <h2 id="lessons-h" className={H2}>Learn it, then get asked</h2>
        <p className="mt-2 text-step-0 text-ink-soft">Free sample lessons, no sign-in.</p>
        <ul className="mt-5 grid list-none gap-3 p-0 md:grid-cols-3">
          {LESSONS.map((l) => (
            <li key={l.slug}>
              <Link href={`/lessons/${l.slug}`} className="v2-focus lift3d flex h-full flex-col gap-1 rounded-t-lg border border-line bg-surface-raised p-5 no-underline">
                <span className="text-step--1 font-semibold text-accent">{l.exam}</span>
                <span className="font-serif text-step-2 font-bold text-ink">{l.title}</span>
                <span className="text-step--1 text-ink-soft">{l.minutes} minutes · free</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-x-6">
          <span className="text-step-1 text-ink">Pay once. No subscription.</span>
          <Link href="/pricing" className={INLINE}>See prices</Link>
          <Link href="/students" className={INLINE}>For students</Link>
          <Link href="/parents" className={INLINE}>For parents</Link>
          <Link href="/teachers" className={INLINE}>For teachers</Link>
        </div>
      </section>

      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="faq-h">
        <h2 id="faq-h" className={H2}>Questions people ask</h2>
        <div className="mt-6 max-w-3xl">
          <FaqList faqs={faqs} />
        </div>
      </section>

      <section className={`${WRAP} py-8 pb-24 md:py-12 md:pb-12`} aria-labelledby="final-h">
        <div className="flex flex-col items-start gap-4 rounded-t-lg border border-line bg-accent-soft p-6">
          <h2 id="final-h" className="font-serif text-step-3 font-bold text-ink">Bring your own paper and find out where the marks went.</h2>
          <ButtonLink href="/register" size="lg">{HERO_A.cta}</ButtonLink>
          <p className="text-step--1 text-ink-soft">{HERO_A.small}</p>
        </div>
      </section>

      <StickyCta targetId="hero-cta" label={HERO_A.cta} href="/register" />
    </PublicShell>
  );
}
