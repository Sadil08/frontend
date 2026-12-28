import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** T-UI-6 and T-UI-8 files take colour from tokens only (same rule as src/ui/v2). */
const roots = ['src/components/v2', 'src/content', 'src/app/students', 'src/app/parents', 'src/app/teachers', 'src/app/privacy', 'src/app/terms', 'src/app/about', 'src/app/login', 'src/app/register'];
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) return n === '__tests__' ? [] : walk(p);
    return /\.(tsx?|css)$/.test(n) ? [p] : [];
  });

describe('flow and public screens use tokens only', () => {
  it('no hex colours, rgb() literals (other than rgb(var(--token))) or raw palette classes', () => {
    const files = roots.flatMap((r) => walk(join(process.cwd(), r)));
    expect(files.length).toBeGreaterThan(30);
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
  it('the product name is never typed in visible copy (brand.ts is the source)', () => {
    const bad = roots
      .flatMap((r) => walk(join(process.cwd(), r)))
      .filter((f) => !f.endsWith('brandDefaults.ts'))
      .filter((f) => /\b(Edify|Ediwell)\b/.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
    expect(bad).toEqual([]);
  });
});
