import type { Metadata } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import PublicShell from '@/components/v2/PublicShell';
import TryQuestion from '@/components/try/TryQuestion';

// Not indexed yet: the feature can be switched off, and a search result should not lead to a closed page.
export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/try',
  title: `Try a maths question, marked line by line | ${DEFAULT_BRAND.name}`,
  description: 'Answer one exam-style maths question and see where each mark was earned or lost. No account needed.',
  index: false,
});

export default function TryPage() {
  return (
    <PublicShell>
      <article className="mx-auto w-full max-w-[760px] px-[14px] py-8 md:px-6 md:py-12">
        <h1 className="font-serif text-step-4 font-bold text-ink">Get one question marked</h1>
        <p className="mb-6 mt-3 max-w-prose text-step-1 text-ink-soft">Answer it, press Mark, and see which step earned each mark. No sign-in.</p>
        <TryQuestion />
      </article>
    </PublicShell>
  );
}
