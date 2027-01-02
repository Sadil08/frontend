import type { Metadata } from 'next';
import LibraryLesson from '@/components/lessons/LibraryLesson';
import PublicShell from '@/components/v2/PublicShell';

export const metadata: Metadata = { title: 'Lesson', robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ subject: string; lesson: string }> }) {
  const { subject, lesson } = await params;
  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-[760px] px-[14px] py-6 md:px-6 md:py-10">
        <LibraryLesson subject={subject} slug={lesson} />
      </div>
    </PublicShell>
  );
}
