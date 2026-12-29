import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Cheap guard for the H1/H2 layout fixes. jsdom has no layout, so this checks the class contracts that
 * stop the overflow; scripts/check-overflow.mjs measures scrollWidth in a real browser.
 */
const read = (f: string) => readFileSync(join(process.cwd(), 'src', f), 'utf8');

describe('layout contracts', () => {
  it('H1: workspace grid is a bounded single column on phones and its children can shrink', () => {
    const ws = read('components/workspace/WorkspaceView.tsx');
    expect(ws).toMatch(/grid min-w-0 grid-cols-1 /);
    expect(ws).toMatch(/aria-label="Answer pad" className=\{`\$\{ui\.card\} min-w-0/);
    expect(read('components/workspace/QuestionList.tsx')).toMatch(/min-w-0[^"`]*overflow-x-auto|overflow-x-auto[^"`]*min-w-0/);
    // an overflow-x scroller of fixed-size items still widened the page in mobile Chrome until it was paint-contained
    expect(read('components/workspace/QuestionList.tsx')).toContain('[contain:paint]');
    expect(read('components/workspace/PaperViewer.tsx')).toMatch(/ui\.card\} min-w-0/);
    // the pad measures its wrapper, so the wrapper must not size itself from the canvas
    expect(read('components/workspace/PenCanvas.tsx')).toMatch(/contain: 'inline-size'/);
  });

  it('H2: the inline nav only appears from xl for signed-in users, never wraps, and the hamburger covers the gap', () => {
    const h = read('components/Header.tsx');
    expect(h).toMatch(/!user \? 'hidden md:flex' : long \? 'hidden 2xl:flex' : 'hidden xl:flex'/);
    expect(h).toMatch(/whitespace-nowrap/);
    expect(h).toMatch(/!user \? 'md:hidden' : long \? '2xl:hidden' : 'xl:hidden'/);
  });
});
