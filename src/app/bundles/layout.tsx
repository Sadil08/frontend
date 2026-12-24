import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';

/** The catalogue is empty until papers are added, so it stays out of search results for now (flip `index` when it is full). */
export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/bundles',
  title: `Paper bundles | ${DEFAULT_BRAND.name}`,
  description: `Past paper bundles you can have marked on ${DEFAULT_BRAND.name}.`,
  index: false,
});

export default function BundlesLayout({ children }: { children: ReactNode }) {
  return children;
}
