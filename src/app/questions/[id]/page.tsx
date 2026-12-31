import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QuestionView from '@/components/community/QuestionView';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import type { CommunityQuestion } from '@/services/communityService';
import { serverFetch } from '../serverFetch';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const q = /^\d{1,18}$/.test(id) ? await serverFetch<CommunityQuestion>(`/api/community/questions/${id}`) : null;
  if (!q) return { title: `Question | ${DEFAULT_BRAND.name}`, robots: { index: false, follow: true } };
  return pageMetadata(DEFAULT_BRAND, {
    path: `/questions/${q.id}`,
    title: `${q.title} | ${DEFAULT_BRAND.name}`,
    description: (q.body || q.title).replace(/\s+/g, ' ').slice(0, 160),
    // an unanswered question is a thin page: offered to search engines once someone has helped
    index: q.answers.length > 0,
  });
}

export default async function Page({ params }: Params) {
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) notFound();
  // pictures carry server-relative links, so the browser fetches the question again with the session
  const q = await serverFetch<CommunityQuestion>(`/api/community/questions/${id}`);
  return <QuestionView id={Number(id)} initial={q ? { ...q, images: [], answers: q.answers.map((a) => ({ ...a, images: [] })) } : null} />;
}
