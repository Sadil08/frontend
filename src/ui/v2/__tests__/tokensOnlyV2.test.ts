import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Same discipline as the other new screens: colours exist only in tokens.css. */
const roots = ['src/ui/v2', 'src/app/dev'];
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
    return /\.(tsx?|css)$/.test(n) ? [p] : [];
  });

describe('v2 uses tokens only', () => {
  it('no hex colours, rgb() literals (other than rgb(var(--token))) or raw palette classes', () => {
    const files = roots.flatMap((r) => walk(join(process.cwd(), r)));
    expect(files.length).toBeGreaterThan(20);
    const bad: string[] = [];
    for (const f of files) {
      // contrastSpec.ts is the plan fixture (hex on purpose); it is data for the contrast test, not styling
      if (f.endsWith('contrastSpec.ts')) continue;
      const src = readFileSync(f, 'utf8').replace(/rgb\(var\(--[a-z0-9-]+\)(?:\s*\/\s*[0-9.]+)?\)/g, '');
      for (const re of [/#[0-9a-fA-F]{3,8}\b/, /\brgba?\(/, /\bhsla?\(/, /\b(?:bg|text|border|ring|outline|from|to|fill|stroke)-(?:gray|slate|zinc|neutral|stone|blue|red|green|yellow|amber|indigo|purple|violet|primary|secondary|success|warning|danger|white|black)\b/]) {
        const m = src.match(re);
        if (m) bad.push(`${f}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
