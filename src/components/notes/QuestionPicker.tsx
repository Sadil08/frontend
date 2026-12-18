'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { myPaperService } from '@/services/myPaperService';
import { MyPaperSummary, PaperQuestion } from '@/types/marking';
import { Button } from '@/ui/v2/Button';

const ITEM = 'v2-focus v2-state flex min-h-[44px] w-full items-center rounded-t-md border border-line bg-surface-raised px-3 text-left text-step-0 text-ink hover:bg-surface-sunken';

export const questionLabel = (q: PaperQuestion) => q.label || `${q.number}${q.partLabel ? `(${q.partLabel.replace(/[()]/g, '')})` : ''}`;

/** Two short steps: which of your papers, then which question. */
export default function QuestionPicker({ onPick, onClose }: { onPick: (paperId: number, q: PaperQuestion) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [papers, setPapers] = useState<MyPaperSummary[] | null>(null);
  const [paper, setPaper] = useState<MyPaperSummary | null>(null);
  const [questions, setQuestions] = useState<PaperQuestion[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    myPaperService.list().then(setPapers, () => setFailed(true));
  }, []);

  const open = (p: MyPaperSummary) => {
    setPaper(p);
    setQuestions(null);
    myPaperService.getQuestions(String(p.id)).then(setQuestions, () => setFailed(true));
  };

  return (
    <section aria-label={t('notes.addQuestion')} className="flex flex-col gap-2 rounded-t-lg border border-line-strong bg-surface-sunken p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 font-serif text-step-1 font-semibold text-ink">{paper ? t('notes.pickQuestion') : t('notes.pickPaper')}</h2>
        <Button variant="secondary" onClick={onClose}>{t('notes.close')}</Button>
      </div>
      {failed ? <p role="alert" className="m-0 text-step-0 text-negative">{t('notes.loadFailed')}</p> : null}
      {!paper && papers?.length === 0 ? (
        <p className="m-0 text-step-0 text-ink">
          {t('notes.noPapers')} <Link className="v2-focus text-accent underline" href="/my-papers/new">{t('notes.upload')}</Link>
        </p>
      ) : null}
      {paper && questions?.length === 0 ? <p className="m-0 text-step-0 text-ink">{t('notes.noQuestions')}</p> : null}
      <ul className="m-0 flex max-h-80 list-none flex-col gap-2 overflow-auto p-0">
        {!paper
          ? papers?.map((p) => (
              <li key={p.id}>
                <button type="button" className={ITEM} onClick={() => open(p)}>{p.title}</button>
              </li>
            ))
          : questions?.map((q) => (
              <li key={q.id}>
                <button type="button" className={ITEM} onClick={() => onPick(Number(paper.id), q)}>
                  <span className="mr-2 font-semibold">{questionLabel(q)}</span>
                  <span className="min-w-0 truncate">{q.text}</span>
                </button>
              </li>
            ))}
      </ul>
    </section>
  );
}
