'use client';

import { useState, type FormEvent } from 'react';
import { Button, Input } from '@/ui/v2';
import { adminService } from '@/services/adminService';
import type { LessonDto, SubjectDto } from '@/types';
import { ActionError, Panel, SelectField, TextAreaField } from '../kit';

interface Parsed {
  key: number;
  text: string;
  type: 'MCQ' | 'ESSAY';
  marks: string;
  options: { text: string; isCorrect: boolean }[];
  modelAnswer: string;
  imageUrl?: string;
  page: number | null;
}

const said = (e: unknown, otherwise: string) => (e instanceof Error && e.message ? e.message : otherwise);

/** Read a question paper PDF (and optionally its mark scheme), check what came out, then save it all to this paper. */
export default function PdfImport({ paperId, paperType, subjects, lessons, onClose, onSaved }: { paperId: number; paperType: string; subjects: SubjectDto[]; lessons: LessonDto[]; onClose: () => void; onSaved: () => void }) {
  const [questionPdf, setQuestionPdf] = useState<File | null>(null);
  const [answerPdf, setAnswerPdf] = useState<File | null>(null);
  const [subject, setSubject] = useState('');
  const [lesson, setLesson] = useState('');
  const [type, setType] = useState(paperType || 'MIXED');
  const [defaultMarks, setDefaultMarks] = useState('1');
  const [busy, setBusy] = useState<'reading' | 'saving' | null>(null);
  const [problem, setProblem] = useState<string>();
  const [title, setTitle] = useState<string | null>(null);
  const [rows, setRows] = useState<Parsed[] | null>(null);

  const marksOr = (v: string) => Number(v) || Number(defaultMarks) || 1;

  const read = async (e: FormEvent) => {
    e.preventDefault();
    if (!questionPdf) return setProblem('Choose a question paper PDF');
    setProblem(undefined);
    setBusy('reading');
    try {
      const r = await adminService.importFromPdf({
        questionPaper: questionPdf,
        answerPaper: answerPdf ?? undefined,
        subject: subject || undefined,
        lesson: lesson || undefined,
        paperType: type,
        defaultMarks: Number(defaultMarks) || 1,
      });
      setTitle(r.paperTitle);
      // the picture at position i belongs to question i, and stays with it when others are removed
      setRows(
        r.questions.map((q, i) => ({
          key: i,
          text: q.text,
          type: q.type,
          marks: q.marks ? String(q.marks) : '',
          options: q.options ?? [],
          modelAnswer: q.modelAnswer ?? '',
          imageUrl: r.questionImages?.[i] || undefined,
          page: q.startPage,
        })),
      );
    } catch (err) {
      setProblem(said(err, 'The PDF could not be read'));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!rows?.length) return;
    setProblem(undefined);
    setBusy('saving');
    let left = rows;
    try {
      for (const q of rows) {
        await adminService.addQuestion(paperId, {
          text: q.text,
          type: q.type,
          marks: marksOr(q.marks),
          correctAnswerText: q.modelAnswer,
          imageUrl: q.imageUrl,
          requiresImageDisplay: !!q.imageUrl,
          options: q.type === 'MCQ' ? q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect })) : [],
          allowImageAnswer: q.type === 'ESSAY',
          answerTypeHint: q.type === 'ESSAY' ? 'essay' : undefined,
        });
        // drop each saved question, so trying again after a failure cannot add it twice
        left = left.filter((x) => x.key !== q.key);
        setRows(left);
      }
      onSaved();
    } catch (err) {
      setProblem(`${said(err, 'A question could not be saved')} ${left.length} not saved yet; those already saved are on the paper.`);
    } finally {
      setBusy(null);
    }
  };

  const patch = (key: number, p: Partial<Parsed>) => setRows((all) => all?.map((q) => (q.key === key ? { ...q, ...p } : q)) ?? null);
  const names = (items: { name: string }[], empty: string) => [{ value: '', label: empty }, ...items.map((i) => ({ value: i.name, label: i.name }))];
  const pdf = (label: string, set: (f: File | null) => void) => (
    <label className="flex flex-col gap-1 font-semibold">
      {label}
      <input type="file" accept=".pdf,application/pdf" className="v2-focus font-normal" onChange={(e) => set(e.target.files?.[0] ?? null)} />
    </label>
  );

  return (
    <Panel
      title="Import questions from PDF"
      aside={
        <Button variant="quiet" disabled={busy !== null} onClick={onClose}>
          Close
        </Button>
      }
    >
      {rows === null ? (
        <form onSubmit={read} noValidate className="flex flex-col gap-3" aria-label="Import questions from PDF">
          {pdf('Question paper PDF', setQuestionPdf)}
          {pdf('Answer or mark scheme PDF (optional)', setAnswerPdf)}
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} options={names(subjects, 'None')} />
            <SelectField label="Lesson (optional)" value={lesson} onChange={(e) => setLesson(e.target.value)} options={names(lessons, 'None')} />
            <SelectField
              label="Paper type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              options={[
                { value: 'MCQ', label: 'MCQ only' },
                { value: 'ESSAY', label: 'Essay only' },
                { value: 'MIXED', label: 'Mixed (detect)' },
              ]}
            />
            <Input label="Default marks" type="number" min={1} value={defaultMarks} onChange={(e) => setDefaultMarks(e.target.value)} />
          </div>
          <ActionError>{problem}</ActionError>
          <div className="adm-actions">
            <Button type="submit" loading={busy === 'reading'} loadingLabel="Reading, about half a minute" disabled={!questionPdf}>
              Read with AI
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          {title ? <p>Detected paper: {title}</p> : null}
          <p className="text-ink-soft">
            {rows.length} questions, {rows.reduce((s, q) => s + marksOr(q.marks), 0)} marks. Check and correct them before saving.
          </p>
          {rows.map((q, i) => (
            <fieldset key={q.key} className="flex flex-col gap-2 rounded-t-md border border-line p-3">
              <legend className="font-semibold">
                Q{i + 1}
                {q.page ? `, page ${q.page}` : ''}
                {q.imageUrl ? ', with picture' : ''}
              </legend>
              <TextAreaField label={`Text of Q${i + 1}`} rows={3} value={q.text} onChange={(e) => patch(q.key, { text: e.target.value })} />
              <div className="flex flex-wrap items-end gap-3">
                <SelectField
                  label={`Type of Q${i + 1}`}
                  value={q.type}
                  onChange={(e) => {
                    const next = e.target.value as Parsed['type'];
                    patch(q.key, { type: next, options: next === 'MCQ' && !q.options.length ? [0, 1, 2, 3].map(() => ({ text: '', isCorrect: false })) : q.options });
                  }}
                  options={[
                    { value: 'MCQ', label: 'MCQ' },
                    { value: 'ESSAY', label: 'Essay' },
                  ]}
                />
                <Input label={`Marks for Q${i + 1}`} type="number" min={1} max={100} value={q.marks || defaultMarks} onChange={(e) => patch(q.key, { marks: e.target.value })} />
                <Button variant="quiet" disabled={busy !== null} aria-label={`Remove Q${i + 1}`} onClick={() => setRows(rows.filter((x) => x.key !== q.key))}>
                  Remove
                </Button>
              </div>
              {q.type === 'MCQ' ? (
                q.options.map((o, j) => (
                  <div key={j} className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[10rem] flex-1">
                      <Input label={`Q${i + 1} option ${String.fromCharCode(65 + j)}`} value={o.text} onChange={(e) => patch(q.key, { options: q.options.map((x, k) => (k === j ? { ...x, text: e.target.value } : x)) })} />
                    </div>
                    <label className="flex items-center gap-1 pb-2">
                      <input type="checkbox" checked={o.isCorrect} onChange={(e) => patch(q.key, { options: q.options.map((x, k) => (k === j ? { ...x, isCorrect: e.target.checked } : x)) })} />
                      Correct
                    </label>
                  </div>
                ))
              ) : (
                <TextAreaField label={`Model answer for Q${i + 1}`} rows={2} value={q.modelAnswer} onChange={(e) => patch(q.key, { modelAnswer: e.target.value })} />
              )}
            </fieldset>
          ))}
          <ActionError>{problem}</ActionError>
          <div className="adm-actions">
            <Button disabled={!rows.length} loading={busy === 'saving'} loadingLabel="Saving" onClick={() => void save()}>
              Save all {rows.length} questions
            </Button>
            <Button variant="secondary" disabled={busy !== null} onClick={() => setRows(null)}>
              Upload again
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
