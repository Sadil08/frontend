import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';
import { LESSONS, lessonBySlug } from '@/content/lessons';
import LessonPlayer from '@/components/lessons/LessonPlayer';
import PublicShell from '@/components/v2/PublicShell';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => LESSONS.map((l) => ({ slug: l.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = lessonBySlug((await params).slug);
  if (!lesson) return {};
  return pageMetadata(DEFAULT_BRAND, { path: `/lessons/${lesson.slug}`, title: `${lesson.title}: ${lesson.exam} lesson | ${DEFAULT_BRAND.name}`, description: lesson.summary });
}

export default async function LessonPage({ params }: Props) {
  const lesson = lessonBySlug((await params).slug);
  if (!lesson) notFound();
  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-[720px] px-[14px] py-6 md:px-6 md:py-10">
        <p className="text-step--1 font-semibold text-accent">{lesson.exam} · free sample lesson</p>
        <h1 className="mt-1 font-serif text-step-4 font-bold text-ink">{lesson.title}</h1>
        <p className="mt-2 mb-5 text-step-0 text-ink-soft">{lesson.summary}</p>
        <LessonPlayer lesson={lesson} />
        {lesson.note && <p className="mt-6 text-step--1 text-ink-soft">{lesson.note}</p>}
      </div>
    </PublicShell>
  );
}
