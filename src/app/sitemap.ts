import type { MetadataRoute } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { siteUrl, HOME_UPDATED } from '@/content/seo';
import { GUIDE_SLUGS, guides } from '@/content/guides';
import { LIVE_FEATURE_SLUGS } from '@/content/features';

/** Only the public, indexable pages. Signed-in screens are not listed (and are disallowed in robots.ts). */
export const PUBLIC_PATHS = ['/', ...LIVE_FEATURE_SLUGS.map((s) => `/features/${s}`), '/students', '/parents', '/teachers', '/about', '/privacy', '/terms', '/refunds', '/contact', '/pricing', '/bundles', '/questions', '/guides', ...GUIDE_SLUGS.map((s) => `/guides/${s}`)];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl(DEFAULT_BRAND);
  const updated = new Map(guides(DEFAULT_BRAND).map((g) => [`/guides/${g.slug}`, g.updated]));
  return PUBLIC_PATHS.map((p) => ({
    url: p === '/' ? base : `${base}${p}`,
    lastModified: updated.get(p) ?? HOME_UPDATED,
    changeFrequency: 'monthly',
    priority: p === '/' ? 1 : 0.6,
  }));
}
