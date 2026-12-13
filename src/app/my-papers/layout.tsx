import type { Metadata } from 'next';
import type { ReactNode } from 'react';

/** Signed-in screens: never indexed (search-plan.md). */
export const metadata: Metadata = { title: 'My uploads', robots: { index: false, follow: false } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
