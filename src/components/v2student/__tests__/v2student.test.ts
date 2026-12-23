import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { usesV2Shell } from '@/ui/v2/LegacyChrome';
import { studentNav } from '../StudentFrame';

describe('flag routes', () => {
  it('the old header and footer are hidden on the v2 student routes only while the flag is on', () => {
    for (const p of ['/jobs/abc', '/notebook', '/wallet', '/payment/return', '/payment/cancelled']) {
      expect(usesV2Shell(p, true)).toBe(true);
      expect(usesV2Shell(p, false)).toBe(false);
    }
    expect(usesV2Shell('/jobs', true)).toBe(false);
    expect(usesV2Shell('/jobs/a/b', true)).toBe(false);
    expect(usesV2Shell('/bundles', true)).toBe(false);
    expect(usesV2Shell('/dev/ui')).toBe(true);
  });
});

describe('studentNav', () => {
  it('has the four destinations, marks the current one, and hides leaderboard / progress / cart', () => {
    const items = studentNav('notebook');
    expect(items.map((i) => i.label)).toEqual(['Start', 'My uploads', 'Notepads', 'Bundles']);
    expect(items.filter((i) => i.current).map((i) => i.label)).toEqual(['Notepads']);
    expect(items.map((i) => i.href).join(' ')).not.toMatch(/leaderboard|progress|cart/);
  });
});

/** Same discipline as the rest of v2: colours exist only in tokens.css. */
const roots = ['src/components/v2student', 'src/components/jobs/v2', 'src/components/notebook/v2', 'src/components/credits/v2'];
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
    return /\.(tsx?|css)$/.test(n) ? [p] : [];
  });

describe('v2 student screens use tokens only', () => {
  it('no hex colours, rgb() literals (other than rgb(var(--token))) or raw palette classes', () => {
    const files = roots.flatMap((r) => walk(join(process.cwd(), r)));
    expect(files.length).toBeGreaterThan(15);
    const bad: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, 'utf8').replace(/rgb\(var\(--[a-z0-9-]+\)(?:\s*\/\s*[0-9.]+)?\)/g, '');
      for (const re of [/#[0-9a-fA-F]{3,8}\b/, /\brgba?\(/, /\bhsla?\(/, /\b(?:bg|text|border|ring|outline|from|to|fill|stroke)-(?:gray|slate|zinc|neutral|stone|blue|red|green|yellow|amber|indigo|purple|violet|primary|secondary|success|warning|danger|white|black)\b/]) {
        const m = src.match(re);
        if (m) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('only the notebook filter row scrolls sideways (no other overflow-x in the new screens)', () => {
    const hits: string[] = [];
    for (const f of roots.flatMap((r) => walk(join(process.cwd(), r)))) {
      const src = readFileSync(f, 'utf8');
      if (/overflow-x-(auto|scroll)/.test(src)) hits.push(f);
    }
    expect(hits).toEqual([]);
    const nb = readFileSync(join(process.cwd(), 'src/components/notebook/v2/NotebookV2.tsx'), 'utf8');
    expect(nb.match(/data-scroll-x/g)).toHaveLength(1);
  });
});
