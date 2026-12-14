import type { MetadataRoute } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { siteUrl } from '@/content/seo';

/** Signed-in areas and the API are not for crawlers (search-plan.md, technical checklist). */
export const DISALLOWED = ['/api', '/my-papers', '/jobs', '/notebook', '/notes', '/start', '/admin', '/school', '/teacher', '/student', '/dashboard', '/wallet', '/cart', '/payment'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: DISALLOWED }],
    sitemap: `${siteUrl(DEFAULT_BRAND)}/sitemap.xml`,
  };
}
