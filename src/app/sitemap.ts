import type { MetadataRoute } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { siteUrl } from '@/content/seo';

/** Only the public, indexable pages. Signed-in screens are not listed (and are disallowed in robots.ts). */
export const PUBLIC_PATHS = ['/', '/features/past-paper-marking', '/features/notes', '/features/ai-video-explanations', '/students', '/parents', '/teachers', '/about', '/privacy', '/terms', '/refunds', '/contact', '/pricing'];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl(DEFAULT_BRAND);
  return PUBLIC_PATHS.map((p) => ({ url: p === '/' ? base : `${base}${p}`, changeFrequency: 'monthly', priority: p === '/' ? 1 : 0.6 }));
}
