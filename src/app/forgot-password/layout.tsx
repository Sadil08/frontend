import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';

/** A utility screen reached from an email or the sign-in page: it has no content for search results. */
export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/forgot-password',
  title: `Reset your password | ${DEFAULT_BRAND.name}`,
  description: 'Reset your password with a code sent to your email.',
  index: false,
});

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
