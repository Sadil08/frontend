import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CSS_VAR, PAIRS, PLAN_THEMES, channelsToHex, checkTokens, contrastRatio, parseThemeTokens } from '../contrastSpec';

const css = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');

describe('v2 tokens.css against the plan', () => {
  it('has exactly the plan values for every token in both themes (hex comparison)', () => {
    const { mismatches } = checkTokens(css);
    expect(mismatches).toEqual([]);
  });

  it('passes all 70 contrast checks (35 pairs x day and night)', () => {
    expect(PAIRS.length * 2).toBe(70);
    const { failing } = checkTokens(css);
    expect(failing).toEqual([]);
  });

  it('computes known ratios like the plan table (ink on bg 15.53 day, 15.60 night)', () => {
    expect(contrastRatio(PLAN_THEMES.day.ink, PLAN_THEMES.day.bg)).toBeCloseTo(15.53, 1);
    expect(contrastRatio(PLAN_THEMES.night.ink, PLAN_THEMES.night.bg)).toBeCloseTo(15.6, 1);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });

  it('FAILS when a token in tokens.css drifts from the plan (mismatch detection)', () => {
    const drifted = css.replace('--c-pen: 179 38 30; /* #B3261E */', '--c-pen: 180 38 30; /* #B3261E */');
    expect(drifted).not.toBe(css);
    expect(checkTokens(drifted).mismatches.join('\n')).toContain('day pen');
  });

  it('FAILS when a change would drop contrast under the minimum even if the plan fixture is edited to match', () => {
    // pale ink on the day page: edit both sides, the pair check still catches it
    const drifted = css.replace('--c-ink: 28 27 24;', '--c-ink: 200 200 190;');
    const fixture = structuredClone(PLAN_THEMES);
    fixture.day.ink = channelsToHex('200 200 190');
    const r = checkTokens(drifted, fixture);
    expect(r.mismatches).toEqual([]);
    expect(r.failing.join('\n')).toContain('day ink on bg');
  });

  it('FAILS when a token is deleted', () => {
    const drifted = css.replace(/--c-review-soft: 233 227 246; \/\* #E9E3F6 \*\/\n/, '');
    expect(checkTokens(drifted).mismatches.join('\n')).toContain('day reviewSoft');
  });

  it('parses every token for both themes and rejects malformed channels', () => {
    const parsed = parseThemeTokens(css);
    for (const t of ['day', 'night'] as const) expect(Object.keys(parsed[t]).sort()).toEqual(Object.keys(CSS_VAR).sort());
    expect(channelsToHex('1 2')).toContain('invalid');
    expect(channelsToHex('300 0 0')).toContain('invalid');
  });

  it('never uses pure black or white for surfaces or body text (mode generation rule)', () => {
    for (const t of ['day', 'night'] as const)
      for (const k of ['bg', 'raised', 'sunken', 'ink', 'paper'] as const) expect(['#000000', '#FFFFFF']).not.toContain(PLAN_THEMES[t][k].toUpperCase());
  });

  it('keeps the fixture in step with product/design/tools/contrast.mjs when that file is reachable', async () => {
    const p = join(process.cwd(), '..', 'product', 'design', 'tools', 'contrast.mjs');
    if (!existsSync(p)) return; // standalone checkout: nothing to compare with
    const mod = await import(/* @vite-ignore */ p);
    expect(mod.themes).toEqual(PLAN_THEMES);
    expect(mod.pairs.length).toBe(PAIRS.length);
  });
});
