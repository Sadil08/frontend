'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button, Input } from '@/ui/v2';
import { ActionError, SelectField, TextAreaField } from '@/ui/admin/kit';
import { schoolPaperService, type AddQuestionBody } from '@/services/schoolPaperService';
import { ApiError } from '@/services/apiErrors';
import type { QuestionType, SchoolQuestionDto } from '@/types/school';

type Option = { text: string; correct: boolean };

/** Add or edit one question. An uploaded picture is stored by the server and its text is filled in for review. */
export default function QuestionForm({ paperId, question, busy, error, onSave }: { paperId: number; question: SchoolQuestionDto | null; busy: boolean; error?: string; onSave: (body: AddQuestionBody) => void }) {
  const group = useId();
  const [type, setType] = useState<QuestionType>(question?.type ?? 'ESSAY');
  const [text, setText] = useState(question?.text ?? '');
  const [marks, setMarks] = useState(String(question?.marks ?? 10));
  const [scheme, setScheme] = useState(question?.correctAnswerText ?? '');
  const [imageUrl, setImageUrl] = useState(question?.imageUrl ?? '');
  const [modelUrl, setModelUrl] = useState(question?.modelAnswerImageUrl ?? '');
  // a fresh MCQ starts with two blank options, the first marked correct
  const [options, setOptions] = useState<Option[]>(
    question?.type === 'MCQ' && question.options?.length
      ? question.options.map((o) => ({ text: o.text, correct: !!o.correct }))
      : [
          { text: '', correct: true },
          { text: '', correct: false },
        ],
  );
  const [extracting, setExtracting] = useState<'question' | 'answer' | null>(null);
  const [problem, setProblem] = useState<string>();

  const extract = async (file: File | undefined, docType: 'question' | 'answer') => {
    if (!file) return;
    setExtracting(docType);
    setProblem(undefined);
    try {
      const res = await schoolPaperService.extract(paperId, file, docType);
      if (docType === 'question') {
        setImageUrl(res.imageUrl);
        if (res.extractedText) setText(res.extractedText);
      } else {
        setModelUrl(res.imageUrl);
        if (res.extractedText) setScheme(res.extractedText);
      }
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : 'The picture could not be read. Try again.');
    } finally {
      setExtracting(null);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(marks);
    const mcq = type === 'MCQ';
    const bad = !text.trim() && !imageUrl
      ? 'Add question text or a question picture.'
      : marks.trim() === '' || !Number.isInteger(n) || n < 0 || n > 1000
        ? 'Marks must be a whole number from 0 to 1000.'
        : mcq && options.some((o) => !o.text.trim())
          ? 'Every option needs text.'
          : undefined;
    setProblem(bad);
    if (bad) return;
    onSave({
      text,
      type,
      marks: n,
      correctAnswerText: mcq ? undefined : scheme,
      imageUrl,
      modelAnswerImageUrl: mcq ? '' : modelUrl,
      options: mcq ? options.map((o) => ({ text: o.text.trim(), correct: o.correct })) : undefined,
    });
  };

  const picture = (label: string, url: string, docType: 'question' | 'answer', alt: string) => (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-step-0 font-semibold">
        {label}
        <input type="file" accept="image/*" disabled={extracting !== null} className="v2-focus font-normal" onChange={(e) => void extract(e.target.files?.[0], docType)} />
      </label>
      {extracting === docType ? <p role="status" className="text-ink-soft">Reading the picture…</p> : null}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt} className="max-h-40 self-start rounded-t-sm border border-line" />
      ) : null}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={question ? 'Edit question' : 'Add question'}>
      {picture('Question picture (optional, the text is read from it)', imageUrl, 'question', 'Question')}
      <TextAreaField label="Question text" hint="Filled in from the picture when you upload one. You can edit it." rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      <SelectField
        label="Type"
        value={type}
        onChange={(e) => setType(e.target.value as QuestionType)}
        options={[
          { value: 'ESSAY', label: 'Essay / written' },
          { value: 'MCQ', label: 'MCQ' },
        ]}
      />
      <Input label="Marks" type="number" min={0} max={1000} value={marks} onChange={(e) => setMarks(e.target.value)} />
      {type === 'MCQ' ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-step-0 font-semibold">Options: select the one correct answer (2 to 10)</legend>
          {options.map((o, i) => {
            const letter = String.fromCharCode(65 + i);
            return (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <label className="flex items-center gap-1 pb-2">
                  <input type="radio" name={group} checked={o.correct} onChange={() => setOptions((all) => all.map((x, j) => ({ ...x, correct: j === i })))} />
                  <span className="sr-only">Option {letter} is correct</span>
                </label>
                <div className="min-w-[10rem] flex-1">
                  <Input label={`Option ${letter}`} autoComplete="off" value={o.text} onChange={(e) => setOptions((all) => all.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
                </div>
                <Button
                  type="button"
                  variant="quiet"
                  disabled={options.length <= 2}
                  aria-label={`Remove option ${letter}`}
                  onClick={() =>
                    setOptions((all) => {
                      const next = all.filter((_, j) => j !== i);
                      // keep exactly one correct
                      return next.some((x) => x.correct) ? next : next.map((x, j) => ({ ...x, correct: j === 0 }));
                    })
                  }
                >
                  Remove
                </Button>
              </div>
            );
          })}
          <div>
            <Button type="button" variant="secondary" disabled={options.length >= 10} onClick={() => setOptions((all) => [...all, { text: '', correct: false }])}>
              Add option
            </Button>
          </div>
        </fieldset>
      ) : (
        <>
          <TextAreaField label="Marking scheme or model answer (not shown to students)" rows={3} value={scheme} onChange={(e) => setScheme(e.target.value)} />
          {picture('Model answer picture (optional, never shown to students)', modelUrl, 'answer', 'Model answer')}
        </>
      )}
      <ActionError>{problem ?? error}</ActionError>
      <div className="adm-actions">
        <Button type="submit" loading={busy} loadingLabel="Saving" disabled={extracting !== null}>
          {question ? 'Save' : 'Add'}
        </Button>
      </div>
    </form>
  );
}
