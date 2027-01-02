import type { Metadata } from 'next';
import Progress from '@/components/lessons/Progress';
import PublicShell from '@/components/v2/PublicShell';

export const metadata: Metadata = { title: 'My lesson progress', robots: { index: false } };

export default function Page() {
  return (
    <PublicShell>
      <div className="mx-auto w-full max-w-[760px] px-[14px] py-6 md:px-6 md:py-10">
        <h1 className="mb-4 font-serif text-step-4 font-bold text-ink">My lesson progress</h1>
        <Progress />
      </div>
    </PublicShell>
  );
}
