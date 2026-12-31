import type { ReactNode } from 'react';
import QuestionsShell from '@/components/community/QuestionsShell';

export default function QuestionsLayout({ children }: { children: ReactNode }) {
  return <QuestionsShell>{children}</QuestionsShell>;
}
