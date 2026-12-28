/**
 * SEO helpers for the public pages (product/design/search-plan.md, technical checklist): canonical URLs, metadata and
 * JSON-LD. Structured data is only emitted for things that are visible on the page, and there is deliberately no
 * aggregateRating, review or offer: we have no real reviews and no live prices.
 */
import type { Metadata } from 'next';
import type { Brand } from '@/config/brandDefaults';
import type { Faq } from './marketing';

export const siteUrl = (brand: Brand): string => `https://${brand.domain}`;

export function pageMetadata(brand: Brand, o: { path: string; title: string; description: string; index?: boolean }): Metadata {
  const url = `${siteUrl(brand)}${o.path === '/' ? '' : o.path}`;
  return {
    title: o.title,
    description: o.description,
    alternates: { canonical: o.path },
    robots: o.index === false ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { title: o.title, description: o.description, url, siteName: brand.name, type: 'website', locale: 'en', images: [{ url: `${siteUrl(brand)}/og.png`, width: 1200, height: 630, alt: `${brand.name}: your maths past paper, marked line by line` }] },
    twitter: { card: 'summary_large_image', title: o.title, description: o.description, images: [`${siteUrl(brand)}/og.png`] },
  };
}

type Json = Record<string, unknown>;

/** Official profiles, listed only on the domain they belong to. */
const SOCIAL_PROFILES: Record<string, string[]> = {
  'ediwell.app': [
    'https://www.youtube.com/@ediwellapp',
    'https://www.tiktok.com/@ediwellapp',
    'https://www.instagram.com/ediwellapp/',
    'https://www.facebook.com/profile.php?id=61598040602083',
  ],
};

export const organizationLd = (brand: Brand): Json => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: brand.name,
  url: siteUrl(brand),
  logo: `${siteUrl(brand)}/icon.png`,
  email: brand.supportEmail,
  ...(SOCIAL_PROFILES[brand.domain] ? { sameAs: SOCIAL_PROFILES[brand.domain] } : {}),
});

export const websiteLd = (brand: Brand): Json => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: brand.name,
  url: siteUrl(brand),
  inLanguage: 'en',
});

/** Date the home page copy was last checked. Change it only when the page text really changes. */
export const HOME_UPDATED = '2026-12-28';

/** The tool itself. No aggregateRating and no offers: there are no real reviews and no live prices yet. */
export const applicationLd = (brand: Brand): Json => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: brand.name,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  url: siteUrl(brand),
  description: 'Bring your own Cambridge or Edexcel maths past paper and get each mark explained against the mark scheme.',
  inLanguage: 'en',
  dateModified: HOME_UPDATED,
});

/** A guide. Author and both dates are shown on the page itself, so they may be marked up. */
export const articleLd = (brand: Brand, o: { path: string; headline: string; description: string; author: string; published: string; updated: string }): Json => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  headline: o.headline,
  description: o.description,
  inLanguage: 'en',
  mainEntityOfPage: `${siteUrl(brand)}${o.path}`,
  datePublished: o.published,
  dateModified: o.updated,
  author: { '@type': 'Person', name: o.author },
  publisher: { '@type': 'Organization', name: brand.name, url: siteUrl(brand) },
  image: `${siteUrl(brand)}/og.png`,
});

export const faqLd = (faqs: Faq[]): Json => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

export const breadcrumbLd = (brand: Brand, trail: Array<{ name: string; path: string }>): Json => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: `${siteUrl(brand)}${t.path === '/' ? '' : t.path}` })),
});

/** Serialises JSON-LD so a "</script>" inside a string can never close the tag. */
export const ldString = (data: unknown): string => JSON.stringify(data).replace(/</g, '\\u003c');
