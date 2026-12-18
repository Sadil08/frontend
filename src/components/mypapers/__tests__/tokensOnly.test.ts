import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** New screens must use design tokens only, so the final design can re-theme without touching them. */
const roots = ['src/components/jobs', 'src/components/notebook', 'src/components/credits', 'src/app/jobs', 'src/app/notebook', 'src/components/mypapers', 'src/components/workspace', 'src/app/start', 'src/app/my-papers'];
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
    return /\.(tsx?|css)$/.test(n) ? [p] : [];
  });

describe('new screens use tokens only', () => {
  it('no hex colours, rgb() literals or raw palette classes', () => {
    const bad: string[] = [];
    for (const f of roots.flatMap((r) => walk(join(process.cwd(), r)))) {
      const src = readFileSync(f, 'utf8');
      for (const re of [/#[0-9a-fA-F]{3,8}\b/, /\brgba?\(/, /\b(?:bg|text|border|ring|outline|from|to)-(?:gray|slate|blue|red|green|yellow|indigo|purple|primary|secondary|success|warning|danger|white|black)\b/]) {
        const m = src.match(re);
        if (m) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
