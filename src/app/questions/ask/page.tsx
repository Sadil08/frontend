import type { Metadata } from 'next';
import Link from 'next/link';
import AskForm from '@/components/community/AskForm';
import { ui } from '@/components/mypapers/ui';
import { DEFAULT_BRAND } from '@/config/brandDefaults';

export const metadata: Metadata = { title: `Ask a question | ${DEFAULT_BRAND.name}`, robots: { index: false, follow: true } };

export default function AskQuestionPage() {
  return (
    <div className="space-y-t-md">
      <Link href="/questions" className={`${ui.btnLink} inline-flex min-h-[44px] items-center`}>All questions</Link>
      <h1 className={ui.h1}>Ask a question</h1>
      <AskForm />
    </div>
  );
}
