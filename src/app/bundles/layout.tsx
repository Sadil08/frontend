import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';

/** Bundles are being added, so the catalogue is offered to search engines. */
export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/bundles',
  title: `Paper bundles | ${DEFAULT_BRAND.name}`,
  description: `Past paper bundles you can have marked on ${DEFAULT_BRAND.name}.`,
});

export default function BundlesLayout({ children }: { children: ReactNode }) {
  return children;
}
