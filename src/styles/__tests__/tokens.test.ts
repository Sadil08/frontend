import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const css = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');
const declared = (block: string) => new Set([...block.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

describe('design tokens', () => {
  it('every var() used by tailwind.config.js is declared in tokens.css', () => {
    const cfg = readFileSync(join(root, 'tailwind.config.js'), 'utf8');
    const used = new Set([...cfg.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((m) => m[1]));
    for (const m of cfg.matchAll(/rgb\(var\((--[a-z0-9-]+)\)/g)) used.add(m[1]);
    const root_ = declared(css.slice(0, css.indexOf('@media')));
    const missing = [...used].filter((v) => !root_.has(v));
    expect(used.size).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  it('dark theme overrides only declared colour tokens', () => {
    const split = css.indexOf(":root[data-theme='dark']");
    const light = declared(css.slice(0, split));
    const dark = declared(css.slice(split));
    expect([...dark].filter((v) => !light.has(v))).toEqual([]);
    expect(dark.has('--c-surface')).toBe(true);
  });

  it('does not follow the OS dark setting (the rest of the site is light-only)', () => {
    expect(css).not.toMatch(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  });

  it('is imported by the global stylesheet', () => {
    expect(readFileSync(join(root, 'src/app/globals.css'), 'utf8')).toContain("styles/tokens.css");
  });
});
