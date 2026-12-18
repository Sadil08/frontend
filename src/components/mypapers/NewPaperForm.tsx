'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import FileUploader, { FileUploaderProps } from './FileUploader';
import { myPaperService } from '@/services/myPaperService';
import { PaperBoard } from '@/types/marking';
import { ui } from './ui';

type Ids = { fileIds: string[]; uploading: boolean };
const EMPTY: Ids = { fileIds: [], uploading: false };

export default function NewPaperForm({ upload }: { upload?: FileUploaderProps['upload'] }) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [board, setBoard] = useState<PaperBoard>('CAMBRIDGE');
  const [qp, setQp] = useState<Ids>(EMPTY);
  const [ms, setMs] = useState<Ids>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const busy = qp.uploading || ms.uploading;
  const canSubmit = title.trim().length > 0 && qp.fileIds.length > 0 && !busy && !submitting;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const { id } = await myPaperService.create({
        title: title.trim(),
        subject: 'MATHS',
        board,
        questionPaperFileIds: qp.fileIds,
        ...(ms.fileIds.length ? { markSchemeFileIds: ms.fileIds } : {}),
      });
      router.push(`/my-papers/${id}`);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-t-lg" noValidate>
      <div>
        <label htmlFor="paper-title" className={ui.label}>Paper title <span aria-hidden="true">*</span></label>
        <input
          id="paper-title"
          className={ui.input}
          value={title}
          maxLength={200}
          required
          placeholder="e.g. Pure Maths 1, June 2023"
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div>
        <label htmlFor="paper-board" className={ui.label}>Exam board</label>
        <select id="paper-board" className={ui.input} value={board} onChange={(e) => setBoard(e.target.value as PaperBoard)}>
          <option value="CAMBRIDGE">Cambridge</option>
          <option value="EDEXCEL">Edexcel</option>
          <option value="OTHER">Other</option>
        </select>
        <p className={`${ui.muted} mt-t-2xs`}>Subject: Maths</p>
      </div>
      <FileUploader
        kind="QUESTION_PAPER"
        label="Question paper"
        hint="Photos or a PDF of the question paper. JPG, PNG, WebP or PDF, up to 15 MB each."
        required
        upload={upload}
        onChange={setQp}
      />
      <FileUploader
        kind="MARK_SCHEME"
        label="Mark scheme (optional)"
        hint="If you have the official mark scheme, add it. Otherwise we will write one for you."
        upload={upload}
        onChange={setMs}
      />
      {error && <p className={ui.alertError} role="alert">{error}</p>}
      <div className="flex flex-col gap-t-xs sm:flex-row sm:items-center">
        <button type="submit" className={ui.btnPrimary} disabled={!canSubmit}>
          {submitting ? 'Creating...' : 'Create paper'}
        </button>
        {busy && <p className={ui.muted} role="status">Waiting for uploads to finish...</p>}
        {!busy && qp.fileIds.length === 0 && <p className={ui.muted}>Add at least one question paper file.</p>}
      </div>
    </form>
  );
}
