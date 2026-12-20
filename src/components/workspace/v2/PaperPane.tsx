'use client';

import { useEffect, useState } from 'react';
import type { SignedUrls } from '@/hooks/useSignedUrls';
import type { MyPaperFile, PaperQuestion } from '@/types/marking';
import { Chip } from '@/ui/v2/Chip';
import { SegmentedControl } from '@/ui/v2/SegmentedControl';
import MathText from '../MathText';
import { getFullImageUrl } from '@/utils/imageUrl';
import { resolveFileUrl } from '../PaperViewer';
import { questionLabel } from '../QuestionList';
import { WsIcon } from './icons';

interface Props {
  question: PaperQuestion;
  files: MyPaperFile[];
  urls: SignedUrls;
}

const link =
  'v2-focus inline-flex min-h-[48px] items-center gap-1.5 rounded-t-md px-2 text-step-0 font-semibold text-accent underline underline-offset-2 hover:text-accent-strong';

/**
 * What to print for a question: the stem, the figure picture, then this part, when all of that is known.
 * Without a picture of a figure the full text is shown instead, because it holds the figure described in words.
 */
export function questionParts(q: PaperQuestion): { stem: string | null; part: string } | null {
  if (!q.partText) return null;
  if (q.showsFigure && !q.imageUrl) return null;
  return { stem: q.stem ? q.stem : null, part: q.partText };
}

/** Printed question (serif, 68ch) and the uploaded paper pages, so a diagram can always be looked at. */
export default function PaperPane({ question, files, urls }: Props) {
  const [view, setView] = useState<'question' | 'paper'>('question');
  const [expanded, setExpanded] = useState(false);
  const parts = questionParts(question);
  const pages = files.filter((f) => f.role === 'QUESTION_PAPER');
  const pageIds = pages.map((f) => f.fileId).join(',');
  // a student may have been writing for a while: renew old links the moment the paper is opened
  useEffect(() => {
    if (view === 'paper' && pageIds) void urls.refreshIfStale(pageIds.split(','));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, pageIds]);

  return (
    <section aria-label="Paper" className="ws2-paper" data-view={view} data-expanded={expanded}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="m-0 font-serif text-step-1 font-semibold text-ink">Question {questionLabel(question)}</h2>
        <Chip>
          {question.maxMarks} {question.maxMarks === 1 ? 'mark' : 'marks'}
        </Chip>
        {pages.length > 0 ? <SegmentedControl<'question' | 'paper'>
          label="What to show"
          className="w-full [&_button]:min-h-[48px]"
          options={[
            { value: 'question', label: 'Question' },
            { value: 'paper', label: 'Uploaded paper' },
          ]}
          value={view}
          onChange={setView}
        /> : null}
      </div>
      <div className="ws2-paper-body" data-testid="paper-body">
        {view === 'question' ? (
          <div className="rounded-t-md border border-line bg-surface-raised p-3 font-serif text-[1.15rem] leading-relaxed text-ink" style={{ maxWidth: '68ch' }}>
            {parts ? (
              <>
                {parts.stem ? <p className="m-0 mb-3"><MathText text={parts.stem} /></p> : null}
                {question.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={getFullImageUrl(question.imageUrl)} alt="Figure for this question" className="mb-3 h-auto max-w-full rounded-t-md border border-line bg-surface-raised" data-testid="question-figure" />
                ) : null}
                <p className="m-0"><MathText text={parts.part} /></p>
              </>
            ) : (
              <>
                <MathText text={question.text} />
                {question.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={getFullImageUrl(question.imageUrl)} alt="Diagram for this question" className="mt-2 h-auto max-w-full rounded-t-md border border-line bg-surface-raised" data-testid="question-figure" />
                ) : null}
              </>
            )}
            {question.hasDiagram && !question.imageUrl && pages.length > 0 && (
              <p className="mt-2 font-sans text-step--1 text-ink-soft">
                This question has a diagram.{' '}
                <button type="button" className={link} onClick={() => setView('paper')}>
                  See it in the uploaded paper
                </button>
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {pages.length === 0 && <p className="text-step--1 text-ink-soft">No paper files to show.</p>}
            {pages.map((f, i) => {
              const raw = urls.urlFor(f.fileId);
              const name = f.filename ?? `Page ${i + 1}`;
              if (!raw) return <p key={f.fileId} className="text-step--1 text-ink-soft">{name} is not available right now.</p>;
              const url = resolveFileUrl(raw);
              if (f.contentType === 'application/pdf') {
                return (
                  <div key={f.fileId} className="flex flex-col gap-1">
                    <iframe key={url} title={`Uploaded paper: ${name}`} src={url} className="h-[60dvh] w-full rounded-t-md border border-line bg-surface-raised" />
                    <a href={url} target="_blank" rel="noreferrer" className={link}>
                      <WsIcon name="external" size={18} /> Open {name} in a new tab
                    </a>
                  </div>
                );
              }
              // eslint-disable-next-line @next/next/no-img-element
              return <img key={f.fileId} src={url} alt={`Uploaded paper: ${name}`} onError={() => void urls.refresh(f.fileId)} className="h-auto max-w-full rounded-t-md border border-line bg-surface-raised" />;
            })}
          </div>
        )}
      </div>
      <button type="button" className={`${link} ws2-expand`} aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        <WsIcon name={expanded ? 'collapse' : 'expand'} size={18} /> {expanded ? 'Show less' : 'Show more'}
      </button>
    </section>
  );
}
