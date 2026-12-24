import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { FEATURE_SLUGS, LIVE_FEATURE_SLUGS, featurePages } from '@/content/features';
import { breadcrumbLd, faqLd, pageMetadata } from '@/content/seo';
import { ButtonLink } from '@/ui/v2/Button';
import FaqList from '@/components/v2/FaqList';
import JsonLd from '@/components/v2/JsonLd';
import PublicShell from '@/components/v2/PublicShell';
import DemoCard from '@/components/v2/landing/DemoCard';

const brand = DEFAULT_BRAND;
const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';
const H2 = 'font-serif text-step-2 font-semibold text-ink';

export const dynamicParams = false;
export const generateStaticParams = () => FEATURE_SLUGS.map((slug) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props['params']) => {
  const { slug } = await params;
  return featurePages(brand).find((f) => f.slug === slug);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await find(params);
  return page ? pageMetadata(brand, { path: `/features/${page.slug}`, title: page.title, description: page.description, index: LIVE_FEATURE_SLUGS.includes(page.slug) }) : {};
}

export default async function FeaturePage({ params }: Props) {
  const page = await find(params);
  if (!page) notFound();
  const others = featurePages(brand).filter((f) => f.slug !== page.slug);
  return (
    <PublicShell>
      <JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: page.name, path: `/features/${page.slug}` }])} />
      <JsonLd data={faqLd(page.faq)} />
      <article className={`${WRAP} py-8 md:py-12`}>
        <h1 className="max-w-3xl font-serif text-step-4 font-bold text-ink">{page.h1}</h1>
        <p className="mt-3 max-w-prose text-step-1 text-ink-soft">{page.intro}</p>

        <section aria-label="Walkthrough" className="mt-8 max-w-5xl">
          <DemoCard id={page.demo} wide />
        </section>

        {page.sections.map((s, i) => (
          <section key={s.heading} className="mt-8 max-w-prose" aria-labelledby={`s${i}`}>
            <h2 id={`s${i}`} className={H2}>{s.heading}</h2>
            {s.body.map((b) => (
              <p key={b} className="mt-2 text-step-0 text-ink">{b}</p>
            ))}
          </section>
        ))}

        <section className="mt-10 max-w-3xl" aria-labelledby="faq-h">
          <h2 id="faq-h" className={H2}>Questions people ask</h2>
          <div className="mt-4">
            <FaqList faqs={page.faq} />
          </div>
        </section>

        <div className="mt-10 flex flex-col items-start gap-3 rounded-t-lg border border-line bg-accent-soft p-6">
          <h2 className={H2}>Try the marking now: your first paper is free with Google sign-in</h2>
          <ButtonLink href="/register" size="lg">Upload my paper</ButtonLink>
        </div>

        <nav aria-label="Other features" className="mt-8 flex flex-wrap gap-x-6">
          {others.map((o) => (
            <Link key={o.slug} href={`/features/${o.slug}`} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">
              {o.name}
            </Link>
          ))}
        </nav>
      </article>
    </PublicShell>
  );
}
