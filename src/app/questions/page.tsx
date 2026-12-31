import type { Metadata } from 'next';
import Link from 'next/link';
import QuestionBrowser from '@/components/community/QuestionBrowser';
import { ui } from '@/components/mypapers/ui';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import type { QuestionPage } from '@/services/communityService';
import { serverFetch } from './serverFetch';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/questions',
  title: `Maths and science questions, answered by students | ${DEFAULT_BRAND.name}`,
  description: 'Ask and answer O Level, IGCSE and A Level maths, physics, chemistry and biology questions. Type, photograph or handwrite your working. Free to read.',
});

export default async function QuestionsPage() {
  const first = await serverFetch<QuestionPage>('/api/community/questions');
  return (
    <div className="space-y-t-md">
      <div className="flex flex-wrap items-center justify-between gap-t-sm">
        <h1 className={ui.h1}>Questions</h1>
        <Link href="/questions/ask" className={`${ui.btnPrimary} no-underline`}>Ask a question</Link>
      </div>
      <p className="text-step-0 text-ink-soft">
        Stuck on a maths or science problem? Ask it, or help someone else. O Level, IGCSE and A Level, Cambridge,
        Edexcel and more. Reading is free and needs no account.
      </p>
      <QuestionBrowser initial={first?.items} />
    </div>
  );
}
