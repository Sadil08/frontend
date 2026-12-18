'use client';

import { useEffect, useState } from 'react';
import { SignedUrls } from '@/hooks/useSignedUrls';
import { API_URL } from '@/utils/apiUrl';
import { MyPaperFile, PaperQuestion } from '@/types/marking';
import { ui } from '@/components/mypapers/ui';
import MathText from './MathText';
import { questionLabel } from './QuestionList';

interface Props {
  question: PaperQuestion;
  files: MyPaperFile[];
  /** signed URLs with refresh; they expire after about 5 minutes */
  urls: SignedUrls;
}

/** Local storage mode returns site-relative URLs; presigned ones are absolute. */
export const resolveFileUrl = (url: string) => (url.startsWith('/') ? `${API_URL}${url}` : url);

const seg = 'inline-flex min-h-[2.75rem] items-center rounded-t-md border border-line-strong px-t-sm text-step--1 font-medium text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-on focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export default function PaperViewer({ question, files, urls }: Props) {
  const [view, setView] = useState<'question' | 'paper'>('question');
  const pages = files.filter((f) => f.role === 'QUESTION_PAPER');
  const pageIds = pages.map((f) => f.fileId).join(',');
  // the student may have been writing for a while: renew old links the moment the paper is opened
  useEffect(() => {
    if (view === 'paper' && pageIds) void urls.refreshIfStale(pageIds.split(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, pageIds]);
  return (
    <section aria-label="Paper" className={`${ui.card} min-w-0`}>
      <div className="flex flex-wrap items-center gap-t-xs">
        <h2 className="text-step-1 font-semibold text-ink">Question {questionLabel(question)}</h2>
        <span className="rounded-t-pill border border-line px-t-xs text-step--1 text-ink-soft">{question.maxMarks} {question.maxMarks === 1 ? 'mark' : 'marks'}</span>
        <div role="group" aria-label="What to show" className="ml-auto flex gap-t-2xs">
          <button type="button" className={seg} aria-pressed={view === 'question'} onClick={() => setView('question')}>Question</button>
          <button type="button" className={seg} aria-pressed={view === 'paper'} onClick={() => setView('paper')}>Uploaded paper</button>
        </div>
      </div>
      {view === 'question' ? (
        <div className="mt-t-sm rounded-t-md border border-line bg-surface-sunken p-t-md text-step-1 leading-relaxed text-ink" style={{ maxWidth: '68ch' }}>
          <MathText text={question.text} />
          {question.hasDiagram && <p className={`${ui.muted} mt-t-xs`}>This question has a diagram. Check the uploaded paper to see it.</p>}
        </div>
      ) : (
        <div className="mt-t-sm max-h-[70dvh] space-y-t-sm overflow-auto">
          {pages.length === 0 && <p className={ui.muted}>No paper files to show.</p>}
          {pages.map((f, i) => {
            const raw = urls.urlFor(f.fileId);
            const name = f.filename ?? `Page ${i + 1}`;
            if (!raw) return <p key={f.fileId} className={ui.muted}>{name} is not available right now.</p>;
            const url = resolveFileUrl(raw);
            if (f.contentType === 'application/pdf') {
              return (
                <div key={f.fileId}>
                  <iframe key={url} title={`Uploaded paper: ${name}`} src={url} className="h-[60dvh] w-full rounded-t-md border border-line" />
                  <a href={url} target="_blank" rel="noreferrer" className={ui.btnLink}>Open {name} in a new tab</a>
                </div>
              );
            }
            // eslint-disable-next-line @next/next/no-img-element
            return <img key={f.fileId} src={url} alt={`Uploaded paper: ${name}`} onError={() => void urls.refresh(f.fileId)} className="h-auto max-w-full rounded-t-md border border-line" />;
          })}
        </div>
      )}
    </section>
  );
}
