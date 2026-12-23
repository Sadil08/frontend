import { describe, expect, it } from 'vitest';
import type { NoteBlock } from '@/services/noteService';
import { endOfPage, movePage, pageTitle, pagesOf, removePage } from '../notePages';

const q = (id: string, label = '1(a)'): NoteBlock => ({ id, type: 'QUESTION', paperId: 1, questionId: 1, label, text: 't' });
const img = (id: string, caption = ''): NoteBlock => ({ id, type: 'IMAGE', fileId: 'f', caption });
const ink = (id: string): NoteBlock => ({ id, type: 'INK', strokesJson: '' });
const pg = (id: string): NoteBlock => ({ id, type: 'PAGE' });
const txt = (id: string): NoteBlock => ({ id, type: 'TEXT', text: 'x' });
const ids = (bs: NoteBlock[]) => bs.map((b) => b.id).join(',');

describe('pagesOf', () => {
  it('starts a page at each question or photo and gives it the writing that follows', () => {
    const blocks = [q('q1'), txt('t1'), ink('i1'), img('p1'), ink('i2'), q('q2')];
    const pages = pagesOf(blocks);
    expect(pages.map((p) => [p.start, p.end, p.top?.id, ids(p.body)])).toEqual([
      [0, 3, 'q1', 't1,i1'],
      [3, 5, 'p1', 'i2'],
      [5, 6, 'q2', ''],
    ]);
  });

  it('puts writing before any pasted-in block on a page with an empty top', () => {
    const pages = pagesOf([ink('i0'), q('q1'), ink('i1')]);
    expect(pages).toHaveLength(2);
    expect(pages[0].top).toBeNull();
    expect(ids(pages[0].body)).toBe('i0');
  });

  it('starts a blank page at a PAGE block, even straight after another page', () => {
    const pages = pagesOf([q('q1'), ink('i1'), pg('pg'), ink('i2')]);
    expect(pages.map((p) => [p.start, p.end, p.top?.id ?? null, p.marker, ids(p.body)])).toEqual([
      [0, 2, 'q1', false, 'i1'],
      [2, 4, null, true, 'i2'],
    ]);
  });

  it('has no pages for an empty notepad', () => {
    expect(pagesOf([])).toEqual([]);
  });
});

describe('page operations', () => {
  const blocks = [q('q1'), ink('i1'), q('q2'), txt('t2'), ink('i2'), img('p3'), ink('i3')];
  const pages = pagesOf(blocks);

  it('moves a page as a whole, both ways, and stops at the ends', () => {
    expect(ids(movePage(blocks, pages, 1, -1))).toBe('q2,t2,i2,q1,i1,p3,i3');
    expect(ids(movePage(blocks, pages, 0, 1))).toBe('q2,t2,i2,q1,i1,p3,i3');
    expect(ids(movePage(blocks, pages, 1, 1))).toBe('q1,i1,p3,i3,q2,t2,i2');
    expect(movePage(blocks, pages, 0, -1)).toBe(blocks);
    expect(movePage(blocks, pages, 2, 1)).toBe(blocks);
  });

  it('removes a page with all its blocks', () => {
    expect(ids(removePage(blocks, pages, 1))).toBe('q1,i1,p3,i3');
  });

  it('knows where the end of a page is', () => {
    expect(endOfPage(pages, 0, blocks.length)).toBe(2);
    expect(endOfPage(pages, 2, blocks.length)).toBe(7);
    expect(endOfPage([], 0, 0)).toBe(0);
  });
});

describe('pageTitle', () => {
  it('names a page by its question, its photo caption, or its number', () => {
    const pages = pagesOf([q('q1', '2(b)'), img('p1', 'Printed sheet'), img('p2'), ink('i')]);
    expect(pageTitle(pages[0], 0)).toBe('Question 2(b)');
    expect(pageTitle(pages[1], 1)).toBe('Printed sheet');
    expect(pageTitle(pages[2], 2)).toBe('Photo, page 3');
    expect(pageTitle(pagesOf([ink('x')])[0], 0)).toBe('Page 1');
  });
});
