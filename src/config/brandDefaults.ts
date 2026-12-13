/**
 * Brand defaults, split out of brand.ts (which is a client module) so server components (metadata, JSON-LD,
 * sitemap) can read them. brand.ts re-exports everything here, so it stays the one place the app imports from.
 */
export interface Brand {
  name: string;
  tagline: string;
  supportEmail: string;
  domain: string;
}

export const DEFAULT_BRAND: Brand = {
  name: 'Edify',
  tagline: 'Get your exam papers marked, and learn from every mistake.',
  supportEmail: 'support@edifylabs.app',
  domain: 'edifylabs.app',
};
