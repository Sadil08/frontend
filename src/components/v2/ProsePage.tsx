import type { ReactNode } from 'react';
import PublicShell from './PublicShell';

const WRAP = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';

/** Plain reading page for about, privacy and terms: one H1, sections with H2s, 68ch measure. */
export default function ProsePage({
  title,
  intro,
  sections,
  children,
  before,
}: {
  title: string;
  intro?: string;
  sections: Array<{ heading: string; body: ReactNode[] }>;
  children?: ReactNode;
  before?: ReactNode;
}) {
  return (
    <PublicShell>
      {before}
      <article className={`${WRAP} py-8 md:py-12`}>
        <h1 className="max-w-3xl font-serif text-step-4 font-bold text-ink">{title}</h1>
        {intro ? <p className="mt-3 max-w-prose text-step-1 text-ink-soft">{intro}</p> : null}
        {sections.map((s) => (
          <section key={s.heading} className="mt-8 max-w-prose" aria-labelledby={`h-${slug(s.heading)}`}>
            <h2 id={`h-${slug(s.heading)}`} className="font-serif text-step-2 font-semibold text-ink">{s.heading}</h2>
            {s.body.map((b, i) => (
              <p key={i} className="mt-2 text-step-0 text-ink">{b}</p>
            ))}
          </section>
        ))}
        {children}
      </article>
    </PublicShell>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
