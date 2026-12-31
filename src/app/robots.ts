import type { MetadataRoute } from 'next';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { siteUrl } from '@/content/seo';

/**
 * Signed-in areas and the API are not for crawlers (search-plan.md, technical checklist). Rules match by prefix, so
 * '/student' would also hide the public '/students' page: those two use '/x/' and '/x$' (Google reads '$' as end of path).
 */
export const DISALLOWED = ['/api', '/my-papers', '/jobs', '/notebook', '/notes', '/start', '/admin', '/school', '/teacher/', '/teacher$', '/student/', '/student$', '/dashboard', '/wallet', '/cart', '/payment', '/questions/ask'];

/**
 * Search and answer-engine crawlers named on purpose, so it is clear they are welcome on the public pages. They get
 * the same disallow list as everyone else: student work is never public.
 */
export const WELCOMED_BOTS = ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Google-Extended', 'Applebot', 'DuckDuckBot'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOWED },
      ...WELCOMED_BOTS.map((userAgent) => ({ userAgent, allow: '/', disallow: DISALLOWED })),
    ],
    sitemap: `${siteUrl(DEFAULT_BRAND)}/sitemap.xml`,
  };
}
