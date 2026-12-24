import type { Metadata } from 'next';
import Link from 'next/link';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { guides } from '@/content/guides';
import { breadcrumbLd, pageMetadata } from '@/content/seo';
import JsonLd from '@/components/v2/JsonLd';
import PublicShell from '@/components/v2/PublicShell';

const brand = DEFAULT_BRAND;
const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';

export const metadata: Metadata = pageMetadata(brand, {
  path: '/guides',
  title: `Maths past paper guides: marking, M and A marks, revision | ${brand.name}`,
  description: 'Plain guides for students: how to mark your own maths past paper, how M, A and B marks work, what AI marking can and cannot do, and a revision routine.',
});

export default function GuidesIndex() {
  const all = guides(brand);
  return (
    <PublicShell>
      <JsonLd data={breadcrumbLd(brand, [{ name: brand.name, path: '/' }, { name: 'Guides', path: '/guides' }])} />
      <section className={`${WRAP} py-8 md:py-12`}>
        <h1 className="max-w-3xl font-serif text-step-4 font-bold text-ink">Guides for maths past paper practice</h1>
        <p className="mt-3 max-w-prose text-step-1 text-ink-soft">Short, plain guides for students working through Cambridge and Edexcel maths past papers.</p>
        <ul className="mt-8 flex max-w-3xl flex-col gap-5">
          {all.map((g) => (
            <li key={g.slug} className="rounded-t-lg border border-line bg-surface-raised p-5">
              <h2 className="font-serif text-step-2 font-semibold text-ink">
                <Link href={`/guides/${g.slug}`} className="v2-focus rounded-t-sm text-accent underline underline-offset-2">{g.name}</Link>
              </h2>
              <p className="mt-2 text-step-0 text-ink-soft">{g.answer}</p>
            </li>
          ))}
        </ul>
      </section>
    </PublicShell>
  );
}
