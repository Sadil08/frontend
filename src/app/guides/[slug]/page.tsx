import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { GUIDE_AUTHOR, GUIDE_SLUGS, formatDate, guides } from '@/content/guides';
import { articleLd, breadcrumbLd, faqLd, pageMetadata } from '@/content/seo';
import { ButtonLink } from '@/ui/v2/Button';
import FaqList from '@/components/v2/FaqList';
import JsonLd from '@/components/v2/JsonLd';
import PublicShell from '@/components/v2/PublicShell';

const brand = DEFAULT_BRAND;
const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';
const H2 = 'font-serif text-step-2 font-semibold text-ink';

export const dynamicParams = false;
export const generateStaticParams = () => GUIDE_SLUGS.map((slug) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props['params']) => {
  const { slug } = await params;
  return guides(brand).find((g) => g.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await find(params);
  return g ? pageMetadata(brand, { path: `/guides/${g.slug}`, title: g.title, description: g.description }) : {};
}

export default async function GuidePage({ params }: Props) {
  const g = await find(params);
  if (!g) notFound();
  const path = `/guides/${g.slug}`;
  const related = g.related.map((s) => guides(brand).find((x) => x.slug === s)).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <PublicShell>
      <JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Guides', path: '/guides' }, { name: g.name, path }])} />
      <JsonLd data={articleLd(brand, { path, headline: g.h1, description: g.description, author: GUIDE_AUTHOR.name, published: g.published, updated: g.updated })} />
      <JsonLd data={faqLd(g.faq)} />
      <article className={`${WRAP} py-8 md:py-12`}>
        <h1 className="max-w-3xl font-serif text-step-4 font-bold text-ink">{g.h1}</h1>
        <p className="mt-3 max-w-prose text-step-1 text-ink-soft">{g.answer}</p>
        <p className="mt-3 max-w-prose text-step--1 text-ink-soft">
          Written by {GUIDE_AUTHOR.name}, {GUIDE_AUTHOR.role.toLowerCase()} of {brand.name}. Last updated <time dateTime={g.updated}>{formatDate(g.updated)}</time>.
        </p>

        {g.sections.map((s, i) => (
          <section key={s.heading} className="mt-8 max-w-prose" aria-labelledby={`s${i}`}>
            <h2 id={`s${i}`} className={H2}>{s.heading}</h2>
            {s.answer ? <p className="mt-2 text-step-0 font-semibold text-ink">{s.answer}</p> : null}
            {s.body.map((b) => (
              <p key={b} className="mt-2 text-step-0 text-ink">{b}</p>
            ))}
            {s.list ? (
              <ul className="mt-2 list-disc pl-6 text-step-0 text-ink">
                {s.list.map((li) => (
                  <li key={li} className="mt-1">{li}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}

        <section className="mt-10 max-w-3xl" aria-labelledby="faq-h">
          <h2 id="faq-h" className={H2}>Questions people ask</h2>
          <div className="mt-4">
            <FaqList faqs={g.faq} />
          </div>
        </section>

        <div className="mt-10 flex flex-col items-start gap-3 rounded-t-lg border border-line bg-accent-soft p-6">
          <h2 className={H2}>Try it on your own paper: your first paper is free with Google sign-in</h2>
          <ButtonLink href="/register" size="lg">Upload my paper</ButtonLink>
        </div>

        <nav aria-label="Related guides" className="mt-8 max-w-3xl">
          <h2 className={H2}>Related guides</h2>
          <ul className="mt-2 flex flex-col">
            {related.map((r) => (
              <li key={r.slug}>
                <Link href={`/guides/${r.slug}`} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">{r.name}</Link>
              </li>
            ))}
            <li>
              <Link href="/features/past-paper-marking" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">How past paper marking works</Link>
            </li>
            <li>
              <Link href="/pricing" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">Prices</Link>
            </li>
          </ul>
        </nav>
      </article>
    </PublicShell>
  );
}
