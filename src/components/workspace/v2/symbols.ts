/** Maths symbol bar data and the pure text-insertion helper (no DOM, unit tested). */
export interface SymbolDef {
  /** what is shown on the key */
  label: string;
  /** spoken name */
  name: string;
  /** text inserted; `|` marks where the caret goes afterwards (removed from the text) */
  insert: string;
}

/** Plain symbols are inserted as Unicode, so they read well in the answer and in the marker's transcript. */
export const SYMBOLS: SymbolDef[] = [
  { label: '²', name: 'squared', insert: '²' },
  { label: '³', name: 'cubed', insert: '³' },
  { label: '√', name: 'square root', insert: '√' },
  { label: 'π', name: 'pi', insert: 'π' },
  { label: 'θ', name: 'theta', insert: 'θ' },
  { label: '×', name: 'times', insert: '×' },
  { label: '÷', name: 'divide', insert: '÷' },
  { label: '±', name: 'plus or minus', insert: '±' },
  { label: '≤', name: 'less than or equal to', insert: '≤' },
  { label: '≥', name: 'greater than or equal to', insert: '≥' },
  { label: '≠', name: 'not equal to', insert: '≠' },
  { label: '≈', name: 'approximately equal to', insert: '≈' },
  { label: '∞', name: 'infinity', insert: '∞' },
  { label: '°', name: 'degrees', insert: '°' },
  { label: '→', name: 'arrow', insert: '→' },
];

/** Templates for the maths mode ($...$ is rendered with KaTeX in the preview). */
export const TEMPLATES: SymbolDef[] = [
  { label: '$ $', name: 'maths brackets', insert: '$|$' },
  { label: 'a/b', name: 'fraction', insert: '\\frac{|}{}' },
  { label: 'xⁿ', name: 'power', insert: '^{|}' },
  { label: 'xₙ', name: 'subscript', insert: '_{|}' },
];

export interface Inserted {
  value: string;
  caret: number;
}

/** Replaces the selection [start, end) with `text` and says where the caret goes. */
export function insertAt(value: string, start: number, end: number, text: string, maxLength = Infinity): Inserted {
  const s = Math.max(0, Math.min(start, value.length));
  const e = Math.max(s, Math.min(end, value.length));
  const bar = text.indexOf('|');
  const clean = bar >= 0 ? text.slice(0, bar) + text.slice(bar + 1) : text;
  if (value.length - (e - s) + clean.length > maxLength) return { value, caret: s };
  return { value: value.slice(0, s) + clean + value.slice(e), caret: s + (bar >= 0 ? bar : clean.length) };
}
