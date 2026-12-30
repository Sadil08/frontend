import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';

/** Bundles are being added, so the catalogue is offered to search engines. */
export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/bundles',
  title: `Maths past paper bundles to mark with AI | ${DEFAULT_BRAND.name}`,
  description: `Cambridge and Edexcel maths past paper bundles: answer by hand or typing and see every mark explained. Free first paper with Google sign-in.`,
});

export default function BundlesLayout({ children }: { children: ReactNode }) {
  return children;
}
