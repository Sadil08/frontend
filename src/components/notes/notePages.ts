import type { NoteBlock } from '@/services/noteService';

/**
 * A notepad is a list of blocks. A page is a run of them: it starts at a pasted-in block (a question or a photo) and
 * holds the writing blocks (handwriting, typed text) that follow, up to the next page. A PAGE block starts a page with
 * an empty top. Blocks before the first page form a page with an empty top too. So every existing note opens as pages with no change to its data.
 */
export interface NotePage {
  /** Index in the block list of the page's first block. */
  start: number;
  /** One past the page's last block. */
  end: number;
  /** The pasted-in question or photo, or null for a blank top. */
  top: Extract<NoteBlock, { type: 'QUESTION' | 'IMAGE' }> | null;
  /** True when the page begins with a PAGE block (a blank top that was added on purpose). */
  marker: boolean;
  /** The writing blocks, in order. */
  body: NoteBlock[];
}

const isTop = (b: NoteBlock): b is Extract<NoteBlock, { type: 'QUESTION' | 'IMAGE' }> => b.type === 'QUESTION' || b.type === 'IMAGE';

export function pagesOf(blocks: NoteBlock[]): NotePage[] {
  const pages: NotePage[] = [];
  let cur: NotePage | null = null;
  blocks.forEach((b, i) => {
    if (isTop(b)) {
      if (cur) cur.end = i;
      cur = { start: i, end: blocks.length, top: b, marker: false, body: [] };
      pages.push(cur);
    } else if (b.type === 'PAGE') {
      if (cur) cur.end = i;
      cur = { start: i, end: blocks.length, top: null, marker: true, body: [] };
      pages.push(cur);
    } else {
      if (!cur) {
        cur = { start: i, end: blocks.length, top: null, marker: false, body: [] };
        pages.push(cur);
      }
      cur.body.push(b);
    }
  });
  return pages;
}

/** What a page is called in the page list. */
export function pageTitle(p: NotePage, n: number): string {
  if (p.top?.type === 'QUESTION') return p.top.gone ? `Page ${n + 1}` : `Question ${p.top.label ?? ''}`.trim();
  if (p.top?.type === 'IMAGE') return p.top.caption?.trim() || `Photo, page ${n + 1}`;
  return `Page ${n + 1}`;
}

/** The blocks with page `a` and page `b` (neighbours) swapped, so a page moves up or down as a whole. */
export function movePage(blocks: NoteBlock[], pages: NotePage[], index: number, by: -1 | 1): NoteBlock[] {
  const j = index + by;
  if (j < 0 || j >= pages.length) return blocks;
  const [first, second] = index < j ? [pages[index], pages[j]] : [pages[j], pages[index]];
  return [
    ...blocks.slice(0, first.start),
    ...blocks.slice(second.start, second.end),
    ...blocks.slice(first.start, first.end),
    ...blocks.slice(second.end),
  ];
}

/** The blocks without page `index`. */
export function removePage(blocks: NoteBlock[], pages: NotePage[], index: number): NoteBlock[] {
  const p = pages[index];
  return p ? [...blocks.slice(0, p.start), ...blocks.slice(p.end)] : blocks;
}

/** Where a block added to the end of page `index` goes (just after its last block). */
export function endOfPage(pages: NotePage[], index: number, total: number): number {
  return pages[index]?.end ?? total;
}
