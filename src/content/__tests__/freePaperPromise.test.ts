import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** FLOW-1: only Google sign-in gets the free paper, so no page may promise it without saying so. */
const PROMISE = /(first (maths )?paper (is )?free)|(free first paper)/i;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === '__tests__' || path.endsWith(join('app', 'dev'))) return [];
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('free paper wording', () => {
  it('always says it comes with Google sign-in', () => {
    const bare = sources('src').flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .map((line, i) => ({ line, at: `${path}:${i + 1}` }))
        // button labels stay short; the line beside each of them says how to get it
        .filter(({ line }) => !/^\s*(\/\/|\/?\*)|\bcta:|<ButtonLink/.test(line) && PROMISE.test(line) && !/google/i.test(line))
        .map(({ at }) => at),
    );
    expect(bare).toEqual([]);
  });

  it('says so in the small print beside the free-paper buttons', () => {
    for (const line of readFileSync('src/content/marketing.ts', 'utf8').split('\n')) {
      if (/^\s*small: /.test(line)) expect(line).toMatch(/google/i);
    }
  });
});
