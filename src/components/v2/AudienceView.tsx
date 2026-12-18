import Link from 'next/link';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { audiencePage, type AudiencePage } from '@/content/marketing';
import { breadcrumbLd, faqLd } from '@/content/seo';
import { ButtonLink } from '@/ui/v2/Button';
import FaqList from './FaqList';
import JsonLd from './JsonLd';
import PublicShell from './PublicShell';

const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';

/** Students, parents and teachers pages: one hero (positioning.md sets C, D and the teacher line), plain sections, a short FAQ. */
export default function AudienceView({ slug }: { slug: AudiencePage['slug'] }) {
  const brand = DEFAULT_BRAND;
  const p = audiencePage(slug, brand);
  const label = slug.charAt(0).toUpperCase() + slug.slice(1);
  return (
    <PublicShell>
      <JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: label, path: `/${slug}` }])} />
      {p.faq.length ? <JsonLd data={faqLd(p.faq)} /> : null}
      <section className={`${WRAP} py-8 md:py-12`} aria-labelledby="aud-h1">
        <nav aria-label="Breadcrumb" className="text-step--1 text-ink-soft">
          <Link href="/" className="v2-focus inline-flex min-h-[44px] min-w-[44px] items-center rounded-t-md underline">{brand.name}</Link> / {label}
        </nav>
        <h1 id="aud-h1" className="mt-2 max-w-3xl font-serif text-step-4 font-bold text-ink md:text-[3rem] md:leading-[1.1]">{p.h1}</h1>
        <p className="mt-3 max-w-prose text-step-1 text-ink-soft">{p.sub}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/register" size="lg">{slug === 'parents' ? 'Try the free first paper' : p.cta}</ButtonLink>
          <ButtonLink href={p.secondary.href} variant="secondary" size="lg">{p.secondary.label}</ButtonLink>
        </div>
        <p className="mt-2 text-step--1 text-ink-soft">Free with Google sign-in. No card needed.</p>
      </section>
      {p.sections.map((s) => (
        <section key={s.heading} className={`${WRAP} py-4 md:py-6`}>
          <div className="max-w-prose rounded-t-lg border border-line bg-surface-raised p-4 md:p-6">
            <h2 className="font-serif text-step-2 font-semibold text-ink">{s.heading}</h2>
            {s.body.map((b, i) => (
              <p key={i} className="mt-2 text-step-0 text-ink">{b}</p>
            ))}
          </div>
        </section>
      ))}
      {slug === 'teachers' ? (
        <section className={`${WRAP} py-4 md:py-6`}>
          <p className="max-w-prose text-step-0 text-ink">
            To talk about a pilot, write to{' '}
            <a data-inline-link className="v2-focus rounded-t-sm font-semibold text-accent underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>.
          </p>
        </section>
      ) : null}
      {p.faq.length ? (
        <section className={`${WRAP} py-8`} aria-labelledby="aud-faq">
          <h2 id="aud-faq" className="font-serif text-step-3 font-bold text-ink">Questions</h2>
          <div className="mt-4 max-w-3xl">
            <FaqList faqs={p.faq} />
          </div>
        </section>
      ) : null}
    </PublicShell>
  );
}
