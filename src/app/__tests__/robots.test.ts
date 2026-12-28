import { describe, expect, it } from 'vitest';
import robots from '../robots';
import { PUBLIC_PATHS } from '../sitemap';

/** Robots rules match by prefix: a public page in the sitemap must never be caught by one. */
function blocked(path: string, rules: string[]): boolean {
  return rules.some((r) => {
    if (r.endsWith('$')) return path === r.slice(0, -1);
    return path.startsWith(r);
  });
}

import { WELCOMED_BOTS } from '../robots';

describe('robots.txt', () => {
  const rules = (robots().rules as { disallow: string[] }[])[0].disallow;
  it('hides the signed-in areas', () => {
    for (const p of ['/student', '/student/classes', '/teacher', '/teacher/x', '/school/classes', '/api/x', '/wallet']) expect(blocked(p, rules)).toBe(true);
  });
  it('never hides a page that is in the sitemap', () => {
    for (const p of PUBLIC_PATHS) expect(blocked(p, rules), p).toBe(false);
  });
  it('names the search and answer crawlers and gives them the same disallow list', () => {
    const all = robots().rules as { userAgent: string; disallow: string[] }[];
    for (const bot of WELCOMED_BOTS) expect(all.find((r) => r.userAgent === bot)?.disallow).toEqual(rules);
  });
});
