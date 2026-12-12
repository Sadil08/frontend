'use client';

import { useState } from 'react';
import { PaperQuestion } from '@/types/marking';
import { ui } from './ui';

interface Row extends PaperQuestion {
  rowKey: number;
}
let rk = 1;
const toRows = (qs: PaperQuestion[]): Row[] => qs.map((q) => ({ ...q, rowKey: rk++ }));

export function validateQuestions(qs: PaperQuestion[]): string[] {
  const problems: string[] = [];
  if (qs.length === 0) problems.push('Add at least one question.');
  qs.forEach((q, i) => {
    const n = i + 1;
    if (!q.number.trim()) problems.push(`Row ${n}: enter a question number.`);
    if (!q.text.trim()) problems.push(`Row ${n}: the question text is empty.`);
    if (!Number.isInteger(q.maxMarks) || q.maxMarks < 0) problems.push(`Row ${n}: marks must be a whole number, 0 or more.`);
  });
  return problems;
}

export interface QuestionsEditorProps {
  initial: PaperQuestion[];
  onSave: (questions: PaperQuestion[]) => Promise<void>;
  disabled?: boolean;
}

/** Editable table of the questions we read from the paper: number, part, text, marks. */
export default function QuestionsEditor({ initial, onSave, disabled }: QuestionsEditorProps) {
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const edit = (key: number, p: Partial<PaperQuestion>) => {
    setSaved(false);
    setRows((rs) => rs.map((r) => (r.rowKey === key ? { ...r, ...p } : r)));
  };
  const strip = (r: Row): PaperQuestion => {
    const { rowKey, ...q } = r;
    void rowKey;
    return q;
  };
  const total = rows.reduce((s, r) => s + (Number.isFinite(r.maxMarks) ? r.maxMarks : 0), 0);

  const save = async () => {
    const qs = rows.map((r, i) => ({ ...strip(r), number: r.number.trim(), partLabel: r.partLabel.trim(), orderIndex: i }));
    const v = validateQuestions(qs);
    setProblems(v);
    setError(null);
    if (v.length) return;
    setSaving(true);
    try {
      await onSave(qs);
      setSaved(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const cell = `${ui.input}`;
  return (
    <section aria-labelledby="questions-heading" className="space-y-t-md">
      <div className="flex items-baseline justify-between gap-t-sm">
        <h2 id="questions-heading" className={ui.h2}>Questions we found</h2>
        <p className={ui.muted} data-testid="total-marks">Total: {total} marks</p>
      </div>
      <p className={ui.muted}>
        Check these against your paper. Fix anything we misread, remove extras, or add missing questions.
      </p>

      <ol className="space-y-t-sm">
        {rows.map((r, i) => (
          <li key={r.rowKey} className="rounded-t-lg border border-line bg-surface-raised p-t-sm">
            <div className="grid grid-cols-3 gap-t-xs sm:grid-cols-[5rem_6rem_1fr_5rem]">
              <div>
                <label className={ui.label} htmlFor={`q-num-${r.rowKey}`}>Number</label>
                <input id={`q-num-${r.rowKey}`} className={cell} value={r.number} disabled={disabled}
                  aria-label={`Question number, row ${i + 1}`} onChange={(e) => edit(r.rowKey, { number: e.target.value })} />
              </div>
              <div>
                <label className={ui.label} htmlFor={`q-part-${r.rowKey}`}>Part</label>
                <input id={`q-part-${r.rowKey}`} className={cell} value={r.partLabel} disabled={disabled} placeholder="b(ii)"
                  aria-label={`Part, row ${i + 1}`} onChange={(e) => edit(r.rowKey, { partLabel: e.target.value })} />
              </div>
              <div className="sm:order-4">
                <label className={ui.label} htmlFor={`q-marks-${r.rowKey}`}>Marks</label>
                <input id={`q-marks-${r.rowKey}`} className={cell} type="number" min={0} step={1} inputMode="numeric"
                  value={Number.isNaN(r.maxMarks) ? '' : r.maxMarks} disabled={disabled}
                  aria-label={`Marks, row ${i + 1}`}
                  onChange={(e) => edit(r.rowKey, { maxMarks: e.target.value === '' ? NaN : Number(e.target.value) })} />
              </div>
              <div className="col-span-3 sm:col-span-1 sm:order-3">
                <label className={ui.label} htmlFor={`q-text-${r.rowKey}`}>Question text</label>
                <textarea id={`q-text-${r.rowKey}`} className={`${cell} min-h-[5rem]`} value={r.text} disabled={disabled}
                  aria-label={`Question text, row ${i + 1}`} onChange={(e) => edit(r.rowKey, { text: e.target.value })} />
              </div>
            </div>
            <div className="mt-t-xs text-right">
              <button type="button" className={ui.btnLink} disabled={disabled}
                onClick={() => { setSaved(false); setRows((rs) => rs.filter((x) => x.rowKey !== r.rowKey)); }}>
                Remove{' '}<span className="sr-only">row {i + 1}</span>
              </button>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-t-xs">
        <button type="button" className={ui.btnSecondary} disabled={disabled}
          onClick={() => { setSaved(false); setRows((rs) => [...rs, { rowKey: rk++, number: '', partLabel: '', text: '', maxMarks: 1 }]); }}>
          Add a question
        </button>
        <button type="button" className={ui.btnPrimary} disabled={disabled || saving} onClick={save}>
          {saving ? 'Saving...' : 'Save questions'}
        </button>
      </div>

      {problems.length > 0 && (
        <ul className={`${ui.alertError} list-disc pl-t-lg`} role="alert">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}
      {error && <p className={ui.alertError} role="alert">{error}</p>}
      {saved && <p className="text-step--1 text-positive" role="status">Questions saved.</p>}
    </section>
  );
}
