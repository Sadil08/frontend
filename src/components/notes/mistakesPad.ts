import type { Mistake } from '@/types/marking';
import { noteService, type NoteBlock } from '@/services/noteService';

export const MISTAKES_TITLE = 'Mistakes';

const TAGS: Record<string, string> = { CARELESS: 'Careless slip', CONCEPT: 'Idea I had wrong', METHOD: 'Wrong method', TIME: 'Ran out of time' };
const key = (id: string | number) => String(id).replace(/[^A-Za-z0-9-]/g, '').slice(0, 36);

/** One page per mistake: the question and what was lost, then room to work on it. The first block's id says which mistake it holds. */
export function mistakePage(m: Mistake): NoteBlock[] {
  const k = key(m.id);
  const why = [TAGS[m.tag] ?? '', m.note ?? ''].filter(Boolean).join('\n\n');
  // With the paper known the real question sits at the top of the page (the first block's id still names the mistake);
  // without it the question goes in as typed text, as before.
  if (m.paperId) {
    return [
      { id: `m-${k}`, type: 'QUESTION', paperId: m.paperId, questionId: Number(m.questionId), label: m.label, text: m.questionText },
      ...(why ? [{ id: `t-${k}`, type: 'TEXT' as const, text: why }] : []),
      { id: `i-${k}`, type: 'INK', strokesJson: '' },
    ];
  }
  return [
    { id: `m-${k}`, type: 'PAGE' },
    { id: `t-${k}`, type: 'TEXT', text: [`${m.label} (${m.awarded}/${m.max})`, m.questionText, why].filter(Boolean).join('\n\n') },
    { id: `i-${k}`, type: 'INK', strokesJson: '' },
  ];
}

export const isMistakeBlock = (b: NoteBlock) => b.id.startsWith('m-');

/** Pages for mistakes that the pad does not have yet. */
export function newMistakePages(existing: NoteBlock[], mistakes: Mistake[]): NoteBlock[] {
  const have = new Set(existing.filter(isMistakeBlock).map((b) => b.id));
  return mistakes.filter((m) => !have.has(`m-${key(m.id)}`)).flatMap(mistakePage);
}

/** The mistakes of each paper that has a name, biggest first, for "one notepad per paper". */
export function mistakesByPaper(mistakes: Mistake[]): { paperId: number; name: string; mistakes: Mistake[] }[] {
  const by = new Map<number, { paperId: number; name: string; mistakes: Mistake[] }>();
  for (const m of mistakes) {
    if (!m.paperId || !m.paperName) continue;
    const g = by.get(m.paperId) ?? { paperId: m.paperId, name: m.paperName, mistakes: [] };
    g.mistakes.push(m);
    by.set(m.paperId, g);
  }
  return [...by.values()].sort((a, b) => b.mistakes.length - a.mistakes.length);
}

/** The title of the pad for one paper. */
export const paperPadTitle = (name: string) => `${MISTAKES_TITLE}: ${name}`.slice(0, 120);

/** Make or top up a Mistakes notepad (all papers by default, or one paper's with its title); returns its id and how many pages were added. */
export async function fillMistakesPad(mistakes: Mistake[], title: string = MISTAKES_TITLE): Promise<{ id: string; added: number }> {
  const found = (await noteService.list(title)).find((n) => n.title === title);
  if (!found) {
    const blocks = newMistakePages([], mistakes);
    const n = await noteService.create(title, blocks);
    return { id: n.id, added: mistakes.length };
  }
  const note = await noteService.get(found.id);
  const more = newMistakePages(note.blocks, mistakes);
  if (more.length) await noteService.save(note.id, { title: note.title, blocks: [...note.blocks, ...more], version: note.version });
  return { id: note.id, added: more.filter((b) => isMistakeBlock(b)).length };
}
