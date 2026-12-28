import { describe, expect, it } from 'vitest';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { llmsText } from '../llms';
import { GUIDE_SLUGS } from '../guides';

describe('llms.txt', () => {
  const text = llmsText(DEFAULT_BRAND);
  it('starts with the product name and a one-line summary', () => {
    expect(text.startsWith(`# ${DEFAULT_BRAND.name}\n\n> `)).toBe(true);
  });
  it('links every guide on this domain', () => {
    for (const s of GUIDE_SLUGS) expect(text).toContain(`https://${DEFAULT_BRAND.domain}/guides/${s}`);
  });
  it('states the limits and makes no invented claims', () => {
    expect(text).toMatch(/no accuracy figures/i);
    expect(text).not.toMatch(/\d+\s?%|guarantee|thousands|best /i);
  });
  it('does not list features that are not live', () => {
    expect(text).not.toContain('/features/notes');
    expect(text).not.toContain('/features/ai-video-explanations');
  });
});
