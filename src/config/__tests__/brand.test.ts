import { describe, expect, it, vi, beforeEach } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_BRAND, fetchBrand, mergeBrand, resetBrandCache } from '@/config/brand';

/**
 * RULE: the old working name must not appear in visible text anywhere under src/.
 * We scan every .ts/.tsx/.css file (tests excluded), strip comments, and drop import/export-from lines
 * (module paths are not visible). Anything left containing "EduApp" (any case, with or without a space)
 * fails the test. Non-visible identifiers must therefore not use the old name either.
 */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return n === '__tests__' ? [] : files(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

describe('brand', () => {
  it('no literal "EduApp" in visible text under src', () => {
    const offenders: string[] = [];
    for (const f of files(join(process.cwd(), 'src'))) {
      const lines = stripComments(readFileSync(f, 'utf8')).split('\n');
      lines.forEach((l, i) => {
        if (/^\s*(import\b|export\b.*\bfrom\b)/.test(l)) return;
        if (/edu\s?app/i.test(l)) offenders.push(`${f}:${i + 1}: ${l.trim()}`);
      });
    }
    expect(offenders).toEqual([]);
  });

  it('defaults are Ediwell', () => {
    expect(DEFAULT_BRAND.name).toBe('Ediwell');
  });

  it('mergeBrand falls back per field', () => {
    expect(mergeBrand({ name: 'Acme', tagline: '' })).toEqual({ ...DEFAULT_BRAND, name: 'Acme' });
    expect(mergeBrand(null)).toEqual(DEFAULT_BRAND);
  });

  describe('fetchBrand', () => {
    beforeEach(() => resetBrandCache());
    it('uses the server values', async () => {
      const f = vi.fn(async () => ({ ok: true, json: async () => ({ name: 'Acme', supportEmail: 'a@b.c' }) })) as unknown as typeof fetch;
      const b = await fetchBrand(f);
      expect(b.name).toBe('Acme');
      expect(b.supportEmail).toBe('a@b.c');
      expect(b.domain).toBe(DEFAULT_BRAND.domain);
    });
    it('falls back to defaults when the request fails', async () => {
      const f = vi.fn(async () => { throw new Error('down'); }) as unknown as typeof fetch;
      expect(await fetchBrand(f)).toEqual(DEFAULT_BRAND);
    });
    it('falls back on non-2xx', async () => {
      const f = vi.fn(async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof fetch;
      expect(await fetchBrand(f)).toEqual(DEFAULT_BRAND);
    });
  });
});
