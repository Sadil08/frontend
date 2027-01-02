import type { Metadata } from 'next';
import Link from 'next/link';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import { LESSONS } from '@/content/lessons';
import PublicShell from '@/components/v2/PublicShell';
import Library from '@/components/lessons/Library';

export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/lessons',
  title: `Free sample lessons | ${DEFAULT_BRAND.name}`,
  description: 'Short lessons with a question after every step and exam-style questions at the end. Free, no sign-in.',
});

export default function LessonsPage() {
  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-[900px] px-[14px] py-8 md:px-6">
        <h1 className="font-serif text-step-4 font-bold text-ink">Lessons</h1>
        <p className="mt-2 text-step-1 text-ink-soft">A question after every step. Free samples, no sign-in.</p>
        <ul className="mt-6 grid list-none gap-4 p-0 md:grid-cols-3">
          {LESSONS.map((l) => (
            <li key={l.slug}>
              <Link href={`/lessons/${l.slug}`} className="v2-focus flex h-full flex-col gap-2 rounded-t-lg border border-line bg-surface-raised p-5 no-underline">
                <span className="text-step--1 font-semibold text-accent">{l.exam}</span>
                <span className="font-serif text-step-2 font-bold text-ink">{l.title}</span>
                <span className="text-step-0 text-ink-soft">{l.summary}</span>
                <span className="mt-auto text-step--1 text-ink-soft">{l.minutes} minutes · free</span>
              </Link>
            </li>
          ))}
        </ul>
        <Library />
      </div>
    </PublicShell>
  );
}
