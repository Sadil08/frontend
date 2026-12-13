/**
 * The approved day/night values and the contrast pairs from product/design/UI-PLAN.md section 6
 * (same data as product/design/tools/contrast.mjs). contrast.test.ts checks tokens.css against THIS fixture:
 * a token edited in tokens.css without updating the plan, or a fixture edited without tokens.css, fails CI.
 */
export type Theme = 'day' | 'night';
export type TokenName =
  | 'bg' | 'raised' | 'sunken' | 'ink' | 'inkSoft' | 'inkFaint' | 'line' | 'lineStrong' | 'accent' | 'accentStrong' | 'onAccent' | 'accentSoft'
  | 'pen' | 'penSoft' | 'positive' | 'positiveSoft' | 'caution' | 'cautionSoft' | 'review' | 'reviewSoft' | 'focus' | 'studentInk' | 'paper';

export const PLAN_THEMES: Record<Theme, Record<TokenName, string>> = {
  day: {
    bg: '#F7F3E8', raised: '#FFFDF7', sunken: '#EEE8D7', ink: '#1C1B18', inkSoft: '#47453B', inkFaint: '#5E5B4E',
    line: '#D8D1BC', lineStrong: '#7D7867', accent: '#243F8F', accentStrong: '#1A2F6E', onAccent: '#FFFFFF', accentSoft: '#E1E7F6',
    pen: '#B3261E', penSoft: '#F8E0DB', positive: '#1B6B3F', positiveSoft: '#DDEFE3', caution: '#7F5200', cautionSoft: '#F6E8C6',
    review: '#5B3BA8', reviewSoft: '#E9E3F6', focus: '#1B4FD8', studentInk: '#1F3A8A', paper: '#FFFEF9',
  },
  night: {
    bg: '#121715', raised: '#1A211E', sunken: '#0D110F', ink: '#ECEFE8', inkSoft: '#BAC1B6', inkFaint: '#97A094',
    line: '#2B3430', lineStrong: '#76817A', accent: '#A3BCFF', accentStrong: '#C2D3FF', onAccent: '#0E1A3D', accentSoft: '#1E2A4B',
    pen: '#FF9E8F', penSoft: '#3A201C', positive: '#8AD8A5', positiveSoft: '#1A3325', caution: '#EBBB5A', cautionSoft: '#382D12',
    review: '#C4B0FF', reviewSoft: '#2A2347', focus: '#B3C8FF', studentInk: '#BBD0FF', paper: '#1C2420',
  },
};

/** token name in this fixture -> CSS custom property in tokens.css */
export const CSS_VAR: Record<TokenName, string> = {
  bg: '--c-surface', raised: '--c-surface-raised', sunken: '--c-surface-sunken', ink: '--c-ink', inkSoft: '--c-ink-soft', inkFaint: '--c-ink-faint',
  line: '--c-line', lineStrong: '--c-line-strong', accent: '--c-accent', accentStrong: '--c-accent-strong', onAccent: '--c-on-accent', accentSoft: '--c-accent-soft',
  pen: '--c-pen', penSoft: '--c-pen-soft', positive: '--c-positive', positiveSoft: '--c-positive-soft', caution: '--c-caution', cautionSoft: '--c-caution-soft',
  review: '--c-review', reviewSoft: '--c-review-soft', focus: '--c-focus', studentInk: '--c-student-ink', paper: '--c-paper',
};

/** [foreground, background, minimum ratio, use]; 4.5 text, 3 UI component, 7 AAA */
export const PAIRS: Array<[TokenName, TokenName, number, string]> = [
  ['ink', 'bg', 4.5, 'body text on page'], ['ink', 'raised', 4.5, 'body text on card'], ['ink', 'sunken', 4.5, 'body text on sunken'],
  ['inkSoft', 'bg', 4.5, 'secondary text on page'], ['inkSoft', 'raised', 4.5, 'secondary text on card'], ['inkSoft', 'sunken', 4.5, 'secondary on sunken'],
  ['inkFaint', 'bg', 4.5, 'tertiary text on page'], ['inkFaint', 'raised', 4.5, 'tertiary text on card'], ['inkFaint', 'sunken', 4.5, 'tertiary on sunken'],
  ['lineStrong', 'bg', 3, 'input/control border on page'], ['lineStrong', 'raised', 3, 'control border on card'],
  ['onAccent', 'accent', 4.5, 'primary button label'], ['accent', 'bg', 4.5, 'accent text/link on page'], ['accent', 'raised', 4.5, 'accent text on card'],
  ['accent', 'accentSoft', 4.5, 'accent text on soft chip'], ['accentStrong', 'accentSoft', 4.5, 'strong accent on soft'],
  ['pen', 'bg', 4.5, 'examiner pen text on page'], ['pen', 'raised', 4.5, 'examiner pen on card'], ['pen', 'penSoft', 4.5, 'lost-mark chip text'],
  ['pen', 'paper', 4.5, 'examiner pen on paper (marked script)'],
  ['positive', 'bg', 4.5, 'awarded text on page'], ['positive', 'raised', 4.5, 'awarded on card'], ['positive', 'positiveSoft', 4.5, 'awarded chip text'], ['positive', 'paper', 4.5, 'tick on paper'],
  ['caution', 'bg', 4.5, 'caution text on page'], ['caution', 'cautionSoft', 4.5, 'caution chip text'],
  ['review', 'bg', 4.5, 'human-review text on page'], ['review', 'reviewSoft', 4.5, 'human-review chip text'],
  ['focus', 'bg', 3, 'focus ring on page'], ['focus', 'raised', 3, 'focus ring on card'], ['focus', 'sunken', 3, 'focus ring on sunken'],
  ['studentInk', 'paper', 7, 'student ink on paper (handwriting; target AAA)'], ['ink', 'paper', 7, 'printed question on paper (AAA)'],
  ['accent', 'sunken', 4.5, 'accent text on sunken'], ['pen', 'sunken', 4.5, 'pen text on sunken'],
];

/* WCAG 2.x relative luminance and ratio */
const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** "36 63 143" -> "#243F8F" */
export function channelsToHex(channels: string): string {
  const parts = channels.trim().split(/\s+/).map(Number);
  if (parts.length !== 3 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) return `invalid(${channels})`;
  return '#' + parts.map((p) => p.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Reads the v2 day/night blocks out of tokens.css text. Missing tokens come back as undefined. */
export function parseThemeTokens(css: string): Record<Theme, Partial<Record<TokenName, string>>> {
  const out: Record<Theme, Partial<Record<TokenName, string>>> = { day: {}, night: {} };
  for (const theme of ['day', 'night'] as const) {
    const m = css.match(new RegExp(`:root\\[data-ui='v2'\\]\\[data-theme='${theme}'\\]\\s*\\{([^}]*)\\}`));
    const body = m ? m[1] : '';
    for (const [name, v] of Object.entries(CSS_VAR) as Array<[TokenName, string]>) {
      const t = body.match(new RegExp(`${v}\\s*:\\s*([0-9]+\\s+[0-9]+\\s+[0-9]+)\\s*;`));
      if (t) out[theme][name] = channelsToHex(t[1]);
    }
  }
  return out;
}

/** Everything that is wrong between a tokens.css text and the plan values: mismatches and failing pairs. */
export function checkTokens(css: string, expected = PLAN_THEMES): { mismatches: string[]; failing: string[] } {
  const actual = parseThemeTokens(css);
  const mismatches: string[] = [];
  const failing: string[] = [];
  for (const theme of ['day', 'night'] as const) {
    for (const name of Object.keys(CSS_VAR) as TokenName[]) {
      const got = actual[theme][name];
      if (got !== expected[theme][name]) mismatches.push(`${theme} ${name}: tokens.css has ${got ?? 'nothing'}, plan has ${expected[theme][name]}`);
    }
    for (const [f, b, min, use] of PAIRS) {
      const fg = actual[theme][f];
      const bg = actual[theme][b];
      if (!fg || !bg) {
        failing.push(`${theme} ${f}/${b}: missing token`);
        continue;
      }
      const r = contrastRatio(fg, bg);
      if (r < min) failing.push(`${theme} ${f} on ${b} (${use}): ${r.toFixed(2)} < ${min}`);
    }
  }
  return { mismatches, failing };
}
