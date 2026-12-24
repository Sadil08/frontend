import type { MetadataRoute } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { siteUrl } from '@/content/seo';
import { GUIDE_SLUGS } from '@/content/guides';
import { LIVE_FEATURE_SLUGS } from '@/content/features';

/** Only the public, indexable pages. Signed-in screens are not listed (and are disallowed in robots.ts). */
export const PUBLIC_PATHS = ['/', ...LIVE_FEATURE_SLUGS.map((s) => `/features/${s}`), '/students', '/parents', '/teachers', '/about', '/privacy', '/terms', '/refunds', '/contact', '/pricing', '/bundles', '/guides', ...GUIDE_SLUGS.map((s) => `/guides/${s}`)];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl(DEFAULT_BRAND);
  return PUBLIC_PATHS.map((p) => ({ url: p === '/' ? base : `${base}${p}`, changeFrequency: 'monthly', priority: p === '/' ? 1 : 0.6 }));
}
