import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { MARKED_EXAMPLE, exampleTotals } from '../markedExample';
import { AUDIENCES, CAN_DO, CANNOT_DO, HERO_A, audiencePage, boardDisclaimer, landingFaq } from '../marketing';
import { applicationLd, breadcrumbLd, faqLd, ldString, pageMetadata, siteUrl } from '../seo';

describe('marked example fixture', () => {
  it('is labelled as an example and says the question is our own', () => {
    expect(MARKED_EXAMPLE.label).toBe('Example');
    expect(MARKED_EXAMPLE.note).toMatch(/our own/i);
  });
  it('totals add up: 3 of 4 marks (M1 A1 M1 A0)', () => {
    expect(exampleTotals()).toEqual({ awarded: 3, available: 4 });
    expect(MARKED_EXAMPLE.lines.flatMap((l) => l.marks.map((m) => m.code))).toEqual(['M1', 'A1', 'M1', 'A0']);
  });
  it('the maths in the example is right', () => {
    const f = (x: number) => 6 * x * x - 18 * x + 12; // derivative of 2x^3 - 9x^2 + 12x
    expect(f(1)).toBe(0);
    expect(f(2)).toBe(0);
    // the wrong factorisation (x-1)(x+2) = x^2 + x - 2, not x^2 - 3x + 2
    const wrong = (x: number) => (x - 1) * (x + 2);
    const right = (x: number) => x * x - 3 * x + 2;
    expect(wrong(3)).not.toBe(right(3));
    expect((3 - 1) * (3 - 2)).toBe(right(3));
  });
  it('a lost mark has a circled part that is really inside its line', () => {
    for (const l of MARKED_EXAMPLE.lines) {
      if (l.marks.some((m) => m.state === 'lost')) expect(l.circle && l.circle.before + l.circle.circled + l.circle.after).toBe(l.text);
    }
  });
});

describe('marketing copy follows positioning.md', () => {
  const all = JSON.stringify([landingFaq(DEFAULT_BRAND), AUDIENCES, CAN_DO, CANNOT_DO, HERO_A, audiencePage('students', DEFAULT_BRAND), audiencePage('parents', DEFAULT_BRAND), audiencePage('teachers', DEFAULT_BRAND)]);
  it('uses the hero A promise and CTA', () => {
    expect(HERO_A.h1).toBe('Past paper marking that shows you where every mark went.');
    expect(HERO_A.cta).toBe('Mark my first paper free');
  });
  it('makes none of the claims the brief forbids', () => {
    expect(all).not.toMatch(/\d+\s?%/);
    expect(all).not.toMatch(/\b\d[\d,]*\+? (students|users|schools|parents)\b/i);
    expect(all).not.toMatch(/examiner-written|exam board approved|endorsed by|testimonial|guaranteed grade/i);
  });
  it('takes the product name from brand defaults, never a literal', () => {
    expect(boardDisclaimer(DEFAULT_BRAND)).toContain(DEFAULT_BRAND.name);
    expect(landingFaq({ ...DEFAULT_BRAND, name: 'Zed' }).find((f) => f.q.includes('connected'))?.a).toContain('Zed');
  });
  it('says the cannot-do list honestly, including accuracy not published', () => {
    expect(CANNOT_DO.join(' ')).toMatch(/not published accuracy/i);
  });
});

describe('seo helpers', () => {
  it('pageMetadata sets canonical, OpenGraph and robots', () => {
    const m = pageMetadata(DEFAULT_BRAND, { path: '/about', title: 'T', description: 'D' });
    expect(m.alternates?.canonical).toBe('/about');
    expect(m.openGraph?.url).toBe(`${siteUrl(DEFAULT_BRAND)}/about`);
    expect(pageMetadata(DEFAULT_BRAND, { path: '/login', title: 'T', description: 'D', index: false }).robots).toMatchObject({ index: false });
  });
  it('JSON-LD has no rating, review or offer, and FAQPage mirrors the list', () => {
    const faqs = landingFaq(DEFAULT_BRAND);
    const text = JSON.stringify([applicationLd(DEFAULT_BRAND), faqLd(faqs), breadcrumbLd(DEFAULT_BRAND, [{ name: 'a', path: '/' }, { name: 'b', path: '/b' }])]);
    expect(text).not.toMatch(/aggregateRating|"review"|"offers"/);
    expect((faqLd(faqs).mainEntity as unknown[]).length).toBe(faqs.length);
  });
  it('ldString cannot be broken out of a script tag', () => {
    expect(ldString({ a: '</script><b>' })).not.toContain('</script>');
  });
});
