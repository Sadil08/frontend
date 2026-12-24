import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { GUIDE_SLUGS, guides } from '../guides';

const all = guides(DEFAULT_BRAND);

describe('guides', () => {
  it('has one entry per slug, in order', () => {
    expect(all.map((g) => g.slug)).toEqual([...GUIDE_SLUGS]);
  });
  it.each(all.map((g) => [g.slug, g] as const))('%s is complete and search-friendly', (_slug, g) => {
    expect(g.title.length).toBeLessThanOrEqual(70);
    expect(g.description.length).toBeGreaterThanOrEqual(90);
    expect(g.description.length).toBeLessThanOrEqual(160);
    expect(g.answer.length).toBeGreaterThan(40);
    expect(g.faq.length).toBeGreaterThanOrEqual(2);
    expect(g.sections.every((s) => s.heading.length > 0 && (s.answer || s.body.length || s.list?.length))).toBe(true);
    expect(g.related.every((r) => GUIDE_SLUGS.includes(r as (typeof GUIDE_SLUGS)[number]) && r !== g.slug)).toBe(true);
    expect(g.updated >= g.published).toBe(true);
  });
  it('promises nothing that is not live or measured', () => {
    const text = JSON.stringify(all).toLowerCase();
    for (const banned of ['video lesson', 'ai chat', 'notebook chat', 'best ', '#1', 'guarantee', 'thousands', '% accurate']) {
      // "does not guarantee" style negatives are allowed through "cannot"; none of the banned strings should be present at all
      expect(text.includes(banned), banned).toBe(false);
    }
  });
});
