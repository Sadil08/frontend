'use client';

import { useState, type FormEvent } from 'react';
import { Button, Input } from '@/ui/v2';
import type { AdminQuestionDto } from '@/types/admin';
import type { LessonDto } from '@/types';
import { ActionError, SelectField, TextAreaField } from '../kit';
import ImageField from './ImageField';
import { draftOf, type Draft, type Field } from './question';

export default function QuestionForm({
  paperId,
  question,
  lessons,
  busy,
  error,
  onSave,
  onQueue,
}: {
  paperId: number;
  question: AdminQuestionDto | null;
  lessons: LessonDto[];
  busy: boolean;
  error?: string;
  onSave: (draft: Draft, files: Map<Field, File>) => void;
  /** only for a new question: keep it here until the batch is processed */
  onQueue: (draft: Draft, files: Map<Field, File>) => void;
}) {
  const [d, setD] = useState<Draft>(() => draftOf(question));
  const [files, setFiles] = useState<Map<Field, File>>(new Map());
  const [problems, setProblems] = useState<{ text?: string; type?: string; marks?: string; answer?: string; options?: string }>({});
  const patch = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const queue = (field: Field, file: File) => setFiles((m) => new Map(m).set(field, file));
  const unqueue = (field: Field) =>
    setFiles((m) => {
      const next = new Map(m);
      next.delete(field);
      return next;
    });
  const option = (i: number, p: Partial<Draft['options'][number]>) => patch({ options: d.options.map((o, j) => (j === i ? { ...o, ...p } : o)) });

  const valid = () => {
    const n = Number(d.marks);
    const p = {
      text: !d.text.trim() && !files.has('question') ? 'Enter the question, or add a picture to the batch' : undefined,
      type: d.type ? undefined : 'Choose a type',
      marks: Number.isInteger(n) && n >= 1 ? undefined : 'Marks must be at least 1',
      answer: d.type === 'ESSAY' && !d.correctAnswerText.trim() && !files.has('modelAnswer') ? 'Enter a model answer, or add a picture to the batch' : undefined,
      options: d.type === 'MCQ' && d.options.some((o) => !o.text.trim()) ? 'Every option needs text' : undefined,
    };
    setProblems(p);
    return !Object.values(p).some(Boolean);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid()) onSave(d, files);
  };
  const check = (label: string, key: 'requiresImageDisplay' | 'hideQuestionText' | 'allowImageAnswer') => (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={d[key]} onChange={(e) => patch({ [key]: e.target.checked })} />
      {label}
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={question ? 'Edit question' : 'Add question'}>
      <TextAreaField label="Question text" rows={3} placeholder={files.has('question') ? 'The text is read in the batch' : undefined} value={d.text} onChange={(e) => patch({ text: e.target.value })} />
      <ActionError>{problems.text}</ActionError>
      <ImageField
        label="Question picture"
        queued={files.has('question')}
        currentUrl={question?.imageUrl}
        onExtracted={(text, imageUrl) => {
          patch({ text, imageUrl });
          unqueue('question');
        }}
        onQueue={(f) => queue('question', f)}
      />
      <SelectField label="Lesson (helps the AI read the question)" value={d.lessonId} onChange={(e) => patch({ lessonId: e.target.value })} options={[{ value: '', label: 'None' }, ...lessons.map((l) => ({ value: String(l.id), label: l.name }))]} />
      <SelectField
        label="Type"
        value={d.type}
        onChange={(e) => patch({ type: e.target.value as Draft['type'] })}
        options={[
          { value: '', label: 'Select a type' },
          { value: 'MCQ', label: 'Multiple choice' },
          { value: 'ESSAY', label: 'Essay or short answer' },
        ]}
      />
      <ActionError>{problems.type}</ActionError>
      <Input label="Marks" type="number" min={1} value={d.marks} error={problems.marks} onChange={(e) => patch({ marks: e.target.value })} />
      {check('Show the picture with the question', 'requiresImageDisplay')}
      {check('Hide the question text (students see only the picture)', 'hideQuestionText')}

      {d.type === 'MCQ' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-step-0 font-semibold">Options: tick the correct one</legend>
          {d.options.map((o, i) => {
            const letter = String.fromCharCode(65 + i);
            return (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <div className="min-w-[10rem] flex-1">
                  <Input label={`Option ${letter}`} autoComplete="off" value={o.text} onChange={(e) => option(i, { text: e.target.value })} />
                </div>
                <label className="flex items-center gap-1 pb-2">
                  <input type="checkbox" checked={o.isCorrect} onChange={(e) => option(i, { isCorrect: e.target.checked })} />
                  Correct<span className="sr-only"> (option {letter})</span>
                </label>
                <Button type="button" variant="quiet" aria-label={`Delete option ${letter}`} onClick={() => patch({ options: d.options.filter((_, j) => j !== i) })}>
                  Delete
                </Button>
              </div>
            );
          })}
          <ActionError>{problems.options}</ActionError>
          <div>
            <Button type="button" variant="secondary" onClick={() => patch({ options: [...d.options, { text: '', isCorrect: false }] })}>
              Add option
            </Button>
          </div>
        </fieldset>
      ) : d.type === 'ESSAY' ? (
        <>
          {check('Students may answer with a picture', 'allowImageAnswer')}
          <SelectField
            label="Suggested way to answer"
            value={d.answerTypeHint}
            onChange={(e) => patch({ answerTypeHint: e.target.value as Draft['answerTypeHint'] })}
            options={[
              { value: 'short', label: 'Short answer (typing)' },
              { value: 'essay', label: 'Essay (either)' },
              { value: 'diagram', label: 'Diagram (picture)' },
            ]}
          />
          <h3 className="font-serif text-step-1 font-semibold">Model answer (used for marking)</h3>
          <ImageField
            label="Model answer picture"
            paperId={paperId}
            queued={files.has('modelAnswer')}
            currentUrl={question?.modelAnswerImageUrl}
            onExtracted={(correctAnswerText, modelAnswerImageUrl) => {
              patch({ correctAnswerText, modelAnswerImageUrl });
              unqueue('modelAnswer');
            }}
            onQueue={(f) => queue('modelAnswer', f)}
          />
          <TextAreaField label="Model answer or explanation" rows={4} placeholder={files.has('modelAnswer') ? 'The text is read in the batch' : undefined} value={d.correctAnswerText} onChange={(e) => patch({ correctAnswerText: e.target.value })} />
          <ActionError>{problems.answer}</ActionError>
        </>
      ) : null}

      <ActionError>{error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          {question ? 'Update question' : 'Add question'}
        </Button>
        {!question && files.size > 0 ? (
          <Button type="button" variant="secondary" onClick={() => valid() && onQueue(d, files)}>
            Queue for batch
          </Button>
        ) : null}
      </div>
    </form>
  );
}
