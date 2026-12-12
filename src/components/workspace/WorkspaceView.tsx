'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import { useAnswerAutosave, DraftProvider } from '@/hooks/useAnswerAutosave';
import { useLoad } from '@/components/mypapers/useLoad';
import { ui } from '@/components/mypapers/ui';
import { Answer, AnswerMode, PaperQuestion, Workspace } from '@/types/marking';
import PenCanvas from './PenCanvas';
import { renderStrokesToBlob } from './drawing';
import { deserialise } from './strokes';
import PaperViewer, { resolveFileUrl } from './PaperViewer';
import QuestionList, { questionLabel } from './QuestionList';
import PhotoAttach, { PhotoItem } from './PhotoAttach';
import TypedAnswer from './TypedAnswer';
import FinishDialog from './FinishDialog';

interface Local {
  mode: AnswerMode;
  text: string;
  strokesJson: string;
  photos: PhotoItem[];
}
const blank: Local = { mode: 'STYLUS', text: '', strokesJson: '', photos: [] };

const hasInk = (json: string) => !!json && deserialise(json).strokes.length > 0;
export const hasContent = (l: Local) =>
  l.mode === 'TYPED' ? l.text.trim().length > 0 : l.mode === 'PHOTO' ? l.photos.length > 0 : hasInk(l.strokesJson);

function fromAnswer(a: Answer | undefined, urls: Record<string, string>): Local {
  if (!a) return blank;
  return {
    mode: a.mode,
    text: a.text ?? '',
    strokesJson: a.strokesJson ?? '',
    photos: a.mode === 'PHOTO' ? (a.fileIds ?? []).map((fileId) => ({ fileId, url: urls[fileId] ? resolveFileUrl(urls[fileId]) : undefined })) : [],
  };
}

/** Builds the save payload lazily. For Write mode it renders the strokes to a PNG and uploads it first. */
function providerFor(l: Local): DraftProvider {
  if (l.mode === 'TYPED') return () => ({ mode: 'TYPED', text: l.text });
  if (l.mode === 'PHOTO') return () => ({ mode: 'PHOTO', fileIds: l.photos.map((p) => p.fileId) });
  return async () => {
    const doc = deserialise(l.strokesJson);
    if (doc.strokes.length === 0) return { mode: 'STYLUS', strokesJson: l.strokesJson, fileIds: [] };
    const blob = await renderStrokesToBlob(doc.strokes, doc.width || 640, doc.height || 360);
    if (!blob) throw new Error('Could not render the pad');
    const file = new File([blob], 'answer.png', { type: 'image/png' });
    const up = await uploadService.upload(file, 'ANSWER_PAGE', { shrink: async (f) => f });
    return { mode: 'STYLUS', strokesJson: l.strokesJson, fileIds: [up.fileId] };
  };
}

const modeBtn = `inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center justify-center rounded-t-md border border-line-strong px-t-md text-step--1 font-medium text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-on focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`;
const MODES: { mode: AnswerMode; label: string }[] = [
  { mode: 'STYLUS', label: 'Write' },
  { mode: 'PHOTO', label: 'Photo' },
  { mode: 'TYPED', label: 'Type' },
];

export default function WorkspaceView({ paperId }: { paperId: string }) {
  const { data, loading, error, reload } = useLoad<Workspace>(() => myPaperService.getWorkspace(paperId), [paperId]);
  const [locals, setLocals] = useState<Record<string, Local> | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const loadedFor = useRef<Workspace | null>(null);
  const localsRef = useRef<Record<string, Local>>({});
  const [epoch, setEpoch] = useState(0);

  const autosave = useAutosaveFor(paperId, reload);

  // Seed local state + versions whenever a fresh workspace arrives (first load, or "Use theirs").
  useEffect(() => {
    if (!data || loadedFor.current === data) return;
    loadedFor.current = data;
    const next: Record<string, Local> = {};
    for (const q of data.questions) {
      const a = data.answers.find((x) => x.questionId === q.id);
      next[q.id!] = fromAnswer(a, data.fileUrls);
      autosave.seedVersion(q.id!, a?.version ?? 0);
    }
    localsRef.current = next;
    setLocals(next);
    setEpoch((n) => n + 1);
    setActiveId((cur) => (cur && next[cur] ? cur : data.questions[0]?.id ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const questions: PaperQuestion[] = useMemo(() => data?.questions ?? [], [data]);

  const select = useCallback(
    (id: string) => {
      void autosave.flush(); // never lose the question we are leaving; drafts are closures so the pad can unmount
      setActiveId(id);
    },
    [autosave]
  );

  const step = useCallback(
    (delta: number) => {
      if (!activeId) return;
      const i = questions.findIndex((q) => q.id === activeId);
      const n = questions[i + delta];
      if (n) select(n.id!);
    },
    [activeId, questions, select]
  );

  // Keyboard: j/k anywhere (not while typing); arrows only inside the question list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      const inList = !!t?.closest?.('nav[aria-label="Questions"]');
      if (e.key === 'j' || (inList && e.key === 'ArrowDown')) {
        e.preventDefault();
        step(1);
      } else if (e.key === 'k' || (inList && e.key === 'ArrowUp')) {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  function update(qid: string, patch: Partial<Local>) {
    const l = { ...(localsRef.current[qid] ?? blank), ...patch };
    localsRef.current = { ...localsRef.current, [qid]: l };
    setLocals(localsRef.current);
    // Switching mode on an empty answer is not an edit; anything else is saved with its mode.
    if (hasContent(l) || patch.mode === undefined) autosave.schedule(qid, providerFor(l));
  }

  async function finish() {
    setFinishError(null);
    const ok = await autosave.flush();
    if (!ok) {
      setFinishError('Some answers are not saved yet, so we have not started marking. Fix the message above and try again.');
      return;
    }
    setFinishing(true);
  }

  if (loading && !data) return <div className={ui.page} role="status">Loading your workspace…</div>;
  if (error || !data) {
    return (
      <div className={ui.page}>
        <p className={ui.alertError} role="alert">{error ?? 'We could not open this paper.'}</p>
        <Link href="/my-papers" className={ui.btnLink}>Back to my uploads</Link>
      </div>
    );
  }
  if (!locals || !activeId || questions.length === 0) {
    return (
      <div className={ui.page}>
        <p className={ui.muted}>This paper has no questions yet.</p>
        <Link href={`/my-papers/${paperId}`} className={ui.btnLink}>Back to the paper</Link>
      </div>
    );
  }

  const q = questions.find((x) => x.id === activeId) ?? questions[0];
  const local = locals[q.id!] ?? blank;
  const answered = new Set(questions.filter((x) => hasContent(locals[x.id!] ?? blank)).map((x) => x.id!));
  const idx = questions.findIndex((x) => x.id === q.id);
  const hasScheme = (data.paper.files ?? []).some((f) => f.role === 'MARK_SCHEME');
  const st = autosave.status;

  return (
    <div className="mx-auto w-full max-w-[96rem] px-t-sm py-t-md">
      <div className="mb-t-sm flex flex-wrap items-center gap-t-sm">
        <Link href={`/my-papers/${paperId}`} className={ui.btnLink}>Back to the paper</Link>
        <h1 className="text-step-1 font-semibold text-ink">{data.paper.title}</h1>
        <p className="ml-auto text-step--1 text-ink-soft" role="status" aria-live="polite" data-testid="save-status">
          {st === 'saving' && 'Saving…'}
          {st === 'saved' && 'Saved'}
          {st === 'dirty' && 'Unsaved changes'}
          {st === 'failed' && (
            <>
              Failed to save.{' '}
              <button type="button" className={ui.btnLink} onClick={() => void autosave.retry()}>Failed - retry</button>
            </>
          )}
        </p>
      </div>

      {autosave.conflictQuestionId && (
        <div role="alert" className={`${ui.alertWarn} mb-t-sm`}>
          <p className="font-semibold">This answer changed in another tab</p>
          <p>Your version is still here and has not been lost. Choose which one to keep.</p>
          <div className="mt-t-xs flex flex-wrap gap-t-xs">
            <button type="button" className={ui.btnPrimary} onClick={() => void autosave.keepMine()}>Use mine</button>
            <button type="button" className={ui.btnSecondary} onClick={autosave.takeTheirs}>Use theirs</button>
          </div>
        </div>
      )}

      <div className="grid gap-t-sm md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1.3fr)]">
        <QuestionList questions={questions} activeId={q.id!} answered={answered} onSelect={select} />
        <PaperViewer question={q} files={data.paper.files ?? []} fileUrls={data.fileUrls} />
        <section aria-label="Answer pad" className={`${ui.card} md:col-start-2 lg:col-start-3`}>
          <div role="group" aria-label="Answer mode" className="mb-t-sm flex flex-wrap items-center gap-t-xs">
            {MODES.map((m) => (
              <button key={m.mode} type="button" className={modeBtn} aria-pressed={local.mode === m.mode} onClick={() => update(q.id!, { mode: m.mode })}>
                {m.label}
              </button>
            ))}
          </div>
          {local.mode === 'STYLUS' && (
            <PenCanvas
              key={`${q.id}:${epoch}`}
              initialStrokesJson={local.strokesJson}
              onChange={(c) => update(q.id!, { strokesJson: c.strokesJson })}
            />
          )}
          {local.mode === 'PHOTO' && <PhotoAttach photos={local.photos} onChange={(photos) => update(q.id!, { photos })} />}
          {local.mode === 'TYPED' && <TypedAnswer value={local.text} onChange={(text) => update(q.id!, { text })} />}

          <div className="mt-t-md flex flex-wrap items-center gap-t-xs">
            <button type="button" className={ui.btnSecondary} onClick={() => step(-1)} disabled={idx === 0}>Previous</button>
            <button type="button" className={ui.btnPrimary} onClick={() => step(1)} disabled={idx === questions.length - 1}>Next question</button>
            <button type="button" className={`${ui.btnSecondary} sm:ml-auto`} onClick={() => void finish()}>Finish and check</button>
          </div>
          {finishError && <p className={`${ui.alertError} mt-t-xs`} role="alert">{finishError}</p>}
          <p className={`${ui.muted} mt-t-xs`}>
            Shortcuts: j next question, k previous. Question {questionLabel(q)} of {questions.length}.
          </p>
        </section>
      </div>

      {finishing && (
        <FinishDialog paperId={paperId} answered={answered.size} total={questions.length} hasSchemeFiles={hasScheme} onClose={() => setFinishing(false)} />
      )}
    </div>
  );
}

function useAutosaveFor(paperId: string, onTheirs: () => void) {
  return useAnswerAutosave({ paperId, onUseTheirs: onTheirs });
}
