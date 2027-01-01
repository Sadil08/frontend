import Link from 'next/link';
import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { AUDIENCES, CAN_DO, CANNOT_DO, DEMOS_HEAD, EXAMPLE_REPORT, WAYS_IN, HERO_A, HOW_IT_WORKS, LIMITS_COPY, TRUST_POINTS, WHY_DIFFERENT, landingFaq } from '@/content/marketing';
import { applicationLd, faqLd, organizationLd, pageMetadata, websiteLd } from '@/content/seo';
import { ButtonLink } from '@/ui/v2/Button';
import { Icon } from '@/ui/v2/icons';
import '@/components/v2/landing/hero3d.css';
import DemoShowcase from '@/components/v2/landing/DemoShowcase';
import ReportPreview from '@/components/v2/landing/ReportPreview';
import FaqList from '@/components/v2/FaqList';
import JsonLd from '@/components/v2/JsonLd';
import PublicShell from '@/components/v2/PublicShell';
import MarkedExample from '@/components/v2/landing/MarkedExample';
import StickyCta from '@/components/v2/landing/StickyCta';
import TryLink from '@/components/try/TryLink';

const brand = DEFAULT_BRAND;

export const metadata: Metadata = pageMetadata(brand, {
  path: '/',
  title: `AI maths past paper marking, handwritten or typed | ${brand.name}`,
  description: 'AI marks your Cambridge or Edexcel maths past paper line by line, handwritten or typed, with every mark explained. Sign in with Google for a free first paper.',
});

const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';
const H2 = 'font-serif text-step-3 font-bold text-ink';

export default function LandingPage() {
  const faqs = landingFaq(brand);
  return (
    <PublicShell>
      <JsonLd data={organizationLd(brand)} />
      <JsonLd data={websiteLd(brand)} />
      <JsonLd data={applicationLd(brand)} />
      <JsonLd data={faqLd(faqs)} />

      {/* 2. Hero (set A) with the marked example beside it (below it on a phone) */}
      <section className={`${WRAP} grid gap-8 py-8 md:py-12 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-12`} aria-labelledby="hero-h">
        <div className="flex flex-col gap-4">
          <h1 id="hero-h" className="font-serif text-step-4 font-bold text-ink md:text-[3rem] md:leading-[1.1]">{HERO_A.h1}</h1>
          <p className="max-w-prose text-step-1 text-ink-soft">{HERO_A.sub}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <ButtonLink id="hero-cta" href="/register" size="lg">{HERO_A.cta}</ButtonLink>
            <ButtonLink href="#example" variant="secondary" size="lg">{HERO_A.secondary}</ButtonLink>
          </div>
          <p className="text-step--1 text-ink-soft">{HERO_A.small}</p>
          <TryLink />
        </div>
        <div id="example" className="min-w-0 scroll-mt-4">
          <MarkedExample compact />
        </div>
      </section>

      {/* 2b. The two ways in */}
      <section className={`${WRAP} py-4 md:py-6`} aria-label="Ways to practise">
        <ul className="grid list-none gap-4 p-0 md:grid-cols-2">
          {WAYS_IN.map((w) => (
            <li key={w.title} className="lift3d flex flex-col items-start gap-2 rounded-t-lg border border-line bg-surface-raised p-5">
              <h2 className="font-serif text-step-2 font-bold text-ink">{w.title}</h2>
              <p className="max-w-prose text-step-0 text-ink-soft">{w.body}</p>
              <ButtonLink href={w.href} variant="secondary" className="mt-auto">{w.cta}</ButtonLink>
            </li>
          ))}
        </ul>
      </section>

      {/* 2c. Animated walkthroughs */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="demo-h">
        <h2 id="demo-h" className={H2}>{DEMOS_HEAD.title}</h2>
        <p className="mt-2 max-w-prose text-step-0 text-ink-soft">{DEMOS_HEAD.lead}</p>
        <div className="mt-6">
          <DemoShowcase />
        </div>
      </section>

      {/* 2d. The report */}
      <section className={`${WRAP} grid gap-6 py-8 md:py-12 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-12`} aria-labelledby="report-h">
        <div className="flex flex-col gap-3">
          <h2 id="report-h" className={H2}>{EXAMPLE_REPORT.title}</h2>
          <p className="max-w-prose text-step-1 text-ink-soft">{EXAMPLE_REPORT.lead}</p>
        </div>
        <div className="min-w-0">
          <ReportPreview />
        </div>
      </section>

      {/* 3. Proof: the same example with the review step and the scheme lines */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="proof-h">
        <h2 id="proof-h" className={H2}>This is what a marked answer looks like</h2>
        <p className="mt-2 max-w-prose text-step-0 text-ink-soft">
          Method marks, accuracy marks, and why. You check what we read before it is marked. Every mark below points to a scheme line.
        </p>
        <div className="mt-6">
          <MarkedExample />
        </div>
      </section>

      {/* 4. How it works */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="how-h">
        <h2 id="how-h" className={H2}>How it works</h2>
        <ol className="mt-6 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((s, i) => (
            <li key={s.title} className="lift3d rounded-t-lg border border-line bg-surface-raised p-4">
              <span className="font-serif text-step-3 font-bold text-pen" aria-hidden="true">{i + 1}</span>
              <h3 className="mt-1 font-serif text-step-1 font-semibold text-ink"><span className="v2-sr-only">Step {i + 1}: </span>{s.title}</h3>
              <p className="mt-1 text-step-0 text-ink-soft">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 5. Why different */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="why-h">
        <h2 id="why-h" className={H2}>Why it is different</h2>
        <ul className="mt-6 grid list-none gap-3 p-0 md:grid-cols-3">
          {WHY_DIFFERENT.map((w) => (
            <li key={w.title} className="lift3d rounded-t-lg border border-line bg-surface-raised p-4">
              <h3 className="font-serif text-step-1 font-semibold text-ink">{w.title}</h3>
              <p className="mt-1 text-step-0 text-ink-soft">{w.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 6. Audiences */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="aud-h">
        <h2 id="aud-h" className={H2}>Who it is for</h2>
        <ul className="mt-6 grid list-none gap-3 p-0 md:grid-cols-3">
          {AUDIENCES.map((a) => (
            <li key={a.slug} className="lift3d flex flex-col items-start gap-2 rounded-t-lg border border-line bg-surface-raised p-4">
              <h3 className="font-serif text-step-1 font-semibold text-ink">{a.title}</h3>
              <p className="text-step-0 text-ink-soft">{a.body}</p>
              <Link href={`/${a.slug}`} className="v2-focus mt-auto inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">
                {a.cta}
                <span className="v2-sr-only">: {a.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 7. Honest limits */}
      <section id="limits" className={`${WRAP} scroll-mt-4 py-8 md:py-12`} aria-labelledby="limits-h">
        <div className="rounded-t-lg border-2 border-line-strong bg-surface-raised p-4 md:p-6">
          <h2 id="limits-h" className={H2}>What it can and cannot do</h2>
          <p className="mt-2 max-w-prose text-step-0 text-ink">{LIMITS_COPY}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-serif text-step-1 font-semibold text-positive">It can</h3>
              <ul className="mt-2 list-none space-y-2 p-0">
                {CAN_DO.map((t) => (
                  <li key={t} className="flex gap-2 text-step-0 text-ink">
                    <Icon name="tick" size={20} strokeWidth={3} className="mt-1 shrink-0 text-positive" />
                    <span className="min-w-0">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-serif text-step-1 font-semibold text-pen">It cannot</h3>
              <ul className="mt-2 list-none space-y-2 p-0">
                {CANNOT_DO.map((t) => (
                  <li key={t} className="flex gap-2 text-step-0 text-ink">
                    <Icon name="cross" size={20} strokeWidth={3} className="mt-1 shrink-0 text-pen" />
                    <span className="min-w-0">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Trust strip */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="trust-h">
        <h2 id="trust-h" className={H2}>Careful with your work</h2>
        <ul className="mt-6 grid list-none gap-3 p-0 md:grid-cols-3">
          {TRUST_POINTS.map((t) => (
            <li key={t.title} className="rounded-t-lg border border-line bg-surface-sunken p-4">
              <h3 className="font-serif text-step-1 font-semibold text-ink">{t.title}</h3>
              <p className="mt-1 text-step-0 text-ink-soft">{t.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-step-0"><Link href="/privacy" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">Read our privacy promise</Link></p>
      </section>

      {/* 9. FAQ */}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="faq-h">
        <h2 id="faq-h" className={H2}>Questions people ask</h2>
        <div className="mt-6 max-w-3xl">
          <FaqList faqs={faqs} />
        </div>
      </section>

      {/* 10. Final call to action */}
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
