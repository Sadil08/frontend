'use client';

import { SESSION_KEY } from '@/utils/session';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import { useAnswerAutosave, DraftProvider } from '@/hooks/useAnswerAutosave';
import { useSignedUrls } from '@/hooks/useSignedUrls';
import { useLoad } from '@/components/mypapers/useLoad';
import { ui } from '@/components/mypapers/ui';
import ModalShell from '@/components/mypapers/ModalShell';
import AnswerScriptCard from '@/components/v2/flow/AnswerScriptCard';
import { Answer, AnswerMode, PaperQuestion, Workspace } from '@/types/marking';
import PenCanvas from './PenCanvas';
import { renderStrokesToBlob } from './drawing';
import { STROKES_WARN_BYTES, deserialise } from './strokes';
import PaperViewer, { resolveFileUrl } from './PaperViewer';
import QuestionList, { questionLabel } from './QuestionList';
import PhotoAttach, { PhotoItem } from './PhotoAttach';
import TypedAnswer from './TypedAnswer';
import FinishDialog from './FinishDialog';
import { useUiSettings } from '@/ui/v2/settings';
import WorkspaceLayoutV2, { WS_KEYS } from './v2/WorkspaceLayoutV2';
import { defaultModeFor } from './v2/prefs';

interface Local {
  mode: AnswerMode;
  text: string;
  strokesJson: string;
  photos: PhotoItem[];
}
const blank: Local = { mode: 'STYLUS', text: '', strokesJson: '', photos: [] };

/** Debounce for ink: only strokesJson is saved here (small, cheap), the PNG is uploaded separately. */
const INK_DEBOUNCE_MS = 600;
/** Upload the pad PNG once the student has paused this long, so a closed tab never leaves a stale picture behind. */
const PNG_IDLE_MS = 10_000;
const LETTER_KEYS = 'ws-letter-shortcuts';

const inkCache = new Map<string, boolean>();
const hasInk = (json: string) => {
  if (!json) return false;
  let v = inkCache.get(json);
  if (v === undefined) {
    if (inkCache.size > 200) inkCache.clear();
    v = deserialise(json).strokes.length > 0;
    inkCache.set(json, v);
  }
  return v;
};
export const hasContent = (l: Local) =>
  l.mode === 'TYPED' ? l.text.trim().length > 0 : l.mode === 'PHOTO' ? l.photos.length > 0 : hasInk(l.strokesJson);

function fromAnswer(a: Answer | undefined): Local {
  if (!a) return blank;
  return {
    mode: a.mode,
    text: a.text ?? '',
    strokesJson: a.strokesJson ?? '',
    photos: a.mode === 'PHOTO' ? (a.fileIds ?? []).map((fileId) => ({ fileId })) : [],
  };
}

interface PngRecord {
  fileId: string;
  /** the strokesJson this PNG was rendered from */
  strokesJson: string;
}

const modeBtn = `inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center justify-center rounded-t-md border border-line-strong px-t-md text-step--1 font-medium text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-accent-on focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus`;
const MODES: { mode: AnswerMode; label: string }[] = [
  { mode: 'STYLUS', label: 'Write' },
  { mode: 'PHOTO', label: 'Photo' },
  { mode: 'TYPED', label: 'Type' },
];

const LOCKED = new Set(['MARKING', 'MARKED']);

/** The new workspace owns the whole screen; its loading, error and locked states sit on the same paper desk. */
function Frame({ v2, children }: { v2: boolean; children: React.ReactNode }) {
  return v2 ? <div className="ws2-plain">{children}</div> : <>{children}</>;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export default function WorkspaceView({ paperId }: { paperId: string }) {
  const v2 = useUiSettings().v2;
  const v2Ref = useRef(v2);
  v2Ref.current = v2;
  const { data, loading, error, reload } = useLoad<Workspace>(() => myPaperService.getWorkspace(paperId), [paperId]);
  const [locals, setLocals] = useState<Record<string, Local> | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [sheeting, setSheeting] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const loadedFor = useRef<Workspace | null>(null);
  const localsRef = useRef<Record<string, Local>>({});
  const [epochs, setEpochs] = useState<Record<string, number>>({});
  const [photoBusy, setPhotoBusy] = useState<Record<string, number>>({});
  const [photoError, setPhotoError] = useState<Record<string, string | null>>({});
  const [letterKeys, setLetterKeys] = useState(false);
  const theirsIds = useRef(new Set<string>());
  const pngRef = useRef<Record<string, PngRecord>>({});
  const pngTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const serverHas = useRef(new Set<string>());
  const objectUrls = useRef(new Map<string, string>());
  const urls = useSignedUrls(data?.fileUrls);

  const autosave = useAnswerAutosave({
    paperId,
    onUseTheirs: (qid) => {
      // only the conflicted question is replaced by the server copy; other pending drafts stay as they are
      theirsIds.current.add(qid);
      reload();
    },
    onSaved: (qid) => serverHas.current.add(qid),
    // A refused save that carried the picture of the pad: forget that picture, the next try uploads a new one.
    onRejected: (qid) => {
      if (!pngRef.current[qid]) return false;
      delete pngRef.current[qid];
      return true;
    },
  });

  useEffect(() => {
    try {
      setLetterKeys(localStorage.getItem(LETTER_KEYS) === '1');
    } catch {
      /* storage may be blocked */
    }
  }, []);

  // Seed local state + versions on first load, and for the conflicted question only after "Use theirs".
  useEffect(() => {
    if (!data || loadedFor.current === data) return;
    const first = loadedFor.current === null;
    loadedFor.current = data;
    const theirs = theirsIds.current;
    theirsIds.current = new Set();
    const next: Record<string, Local> = first ? {} : { ...localsRef.current };
    const bumped: string[] = [];
    for (const q of data.questions) {
      const id = q.id!;
      if (!first && !theirs.has(id) && next[id]) continue;
      const a = data.answers.find((x) => x.questionId === id);
      next[id] = fromAnswer(a);
      // new UI: on a phone with nothing saved yet, start in Photo or Type (the last one used), not Write
      if (!a && v2Ref.current) next[id] = { ...next[id], mode: defaultModeFor(window.innerWidth, safeGet(WS_KEYS.mode)) };
      autosave.seedVersion(id, a?.version ?? 0);
      if (a) serverHas.current.add(id);
      if (a?.mode === 'STYLUS' && a.fileIds?.[0]) pngRef.current[id] = { fileId: a.fileIds[0], strokesJson: a.strokesJson ?? '' };
      else delete pngRef.current[id];
      bumped.push(id);
    }
    localsRef.current = next;
    setLocals(next);
    setEpochs((e) => {
      const n = { ...e };
      bumped.forEach((id) => (n[id] = (n[id] ?? 0) + 1));
      return n;
    });
    setActiveId((cur) => (cur && next[cur] ? cur : data.questions[0]?.id ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const questions: PaperQuestion[] = useMemo(() => data?.questions ?? [], [data]);

  /** Builds the save payload lazily. Ink is saved as strokesJson only; `withPng` also renders and uploads the pad picture. */
  const providerFor = useCallback((qid: string, l: Local, withPng: boolean): DraftProvider => {
    if (l.mode === 'TYPED') {
      const p: DraftProvider = () => ({ mode: 'TYPED', text: l.text });
      p.light = () => ({ mode: 'TYPED', text: l.text });
      return p;
    }
    if (l.mode === 'PHOTO') {
      const p: DraftProvider = () => ({ mode: 'PHOTO', fileIds: l.photos.map((x) => x.fileId) });
      p.light = () => ({ mode: 'PHOTO', fileIds: l.photos.map((x) => x.fileId) });
      return p;
    }
    // STYLUS: keep whatever PNG the server already has until a fresh one is uploaded (never send fileIds: [] for ink)
    const light = () => ({
      mode: 'STYLUS' as const,
      strokesJson: l.strokesJson,
      fileIds: hasInk(l.strokesJson) && pngRef.current[qid] ? [pngRef.current[qid].fileId] : [],
    });
    if (!withPng) {
      const p: DraftProvider = light;
      p.light = light;
      return p;
    }
    const p: DraftProvider = async () => {
      const doc = deserialise(l.strokesJson);
      if (doc.strokes.length === 0) {
        delete pngRef.current[qid];
        return { mode: 'STYLUS', strokesJson: l.strokesJson, fileIds: [] };
      }
      const known = pngRef.current[qid];
      if (known && known.strokesJson === l.strokesJson) return light(); // strokes unchanged: reuse the uploaded PNG
      const blob = await renderStrokesToBlob(doc.strokes, doc.width || 640, doc.height || 360);
      if (!blob) throw new Error('Could not render the pad');
      const file = new File([blob], 'answer.png', { type: 'image/png' });
      const up = await uploadService.upload(file, 'ANSWER_PAGE', { shrink: async (f) => f });
      pngRef.current[qid] = { fileId: up.fileId, strokesJson: l.strokesJson };
      return { mode: 'STYLUS', strokesJson: l.strokesJson, fileIds: [up.fileId] };
    };
    p.light = light;
    return p;
  }, []);

  /** Queue the PNG upload for a question whose picture is out of date (question switch, finish, tab hidden, idle). */
  const commitPng = useCallback(
    (qid: string) => {
      const t = pngTimers.current.get(qid);
      if (t) clearTimeout(t);
      pngTimers.current.delete(qid);
      const l = localsRef.current[qid];
      if (!l || l.mode !== 'STYLUS' || !hasInk(l.strokesJson)) return;
      if (pngRef.current[qid]?.strokesJson === l.strokesJson) return;
      autosave.schedule(qid, providerFor(qid, l, true), { debounceMs: 0 });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [providerFor]
  );

  const leave = useCallback(
    (qid: string | null) => {
      if (qid) commitPng(qid);
      return autosave.flush();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [commitPng, autosave.flush]
  );

  const select = useCallback(
    (id: string) => {
      void leave(activeId); // never lose the question we are leaving; drafts are closures so the pad can unmount
      setActiveId(id);
    },
    [leave, activeId]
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

  // Keyboard (WCAG 2.1.4): Alt+Up / Alt+Down always; arrows only while the question list has focus;
  // plain j / k only when the student turned them on.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finishing || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      const inList = !!t?.closest?.('nav[aria-label="Questions"]');
      const down = e.altKey ? e.key === 'ArrowDown' : (inList && e.key === 'ArrowDown') || (letterKeys && e.key === 'j');
      const up = e.altKey ? e.key === 'ArrowUp' : (inList && e.key === 'ArrowUp') || (letterKeys && e.key === 'k');
      if (down) {
        e.preventDefault();
        step(1);
      } else if (up) {
        e.preventDefault();
        step(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, letterKeys, finishing]);

  // Tab hidden or page going away: make sure the current pad picture is queued too (best effort).
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && activeId) commitPng(activeId);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [activeId, commitPng]);

  // The session ended while working: keep everything, retry as soon as another tab signs in.
  useEffect(() => {
    if (!autosave.sessionExpired) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY && e.newValue) void autosave.retry();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [autosave.sessionExpired, autosave]);

  // New UI: when the connection comes back, save what could not be saved while offline.
  useEffect(() => {
    if (!v2) return;
    const onOnline = () => {
      if (autosave.status === 'failed' || autosave.status === 'dirty') void autosave.retry();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [v2, autosave]);

  useEffect(() => {
    const timers = pngTimers.current;
    const urlsMap = objectUrls.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      urlsMap.forEach((u) => URL.revokeObjectURL?.(u));
      urlsMap.clear();
    };
  }, []);

  function update(qid: string, patch: Partial<Local>) {
    const l = { ...(localsRef.current[qid] ?? blank), ...patch };
    localsRef.current = { ...localsRef.current, [qid]: l };
    setLocals(localsRef.current);
    // Switching mode on an empty answer is not an edit, unless the server already holds an answer for this
    // question: then the saved copy must follow the mode the student sees (and will be marked).
    if (hasContent(l) || patch.mode === undefined || serverHas.current.has(qid)) {
      const stylusInk = l.mode === 'STYLUS' && patch.strokesJson !== undefined;
      autosave.schedule(qid, providerFor(qid, l, false), stylusInk ? { debounceMs: INK_DEBOUNCE_MS } : undefined);
      if (stylusInk) {
        const old = pngTimers.current.get(qid);
        if (old) clearTimeout(old);
        pngTimers.current.set(qid, setTimeout(() => commitPng(qid), PNG_IDLE_MS));
      }
    }
  }

  /** Uploads run here, not in the photo component, so a question switch can never mix photos between answers. */
  async function addPhotos(qid: string, files: File[]) {
    setPhotoError((e) => ({ ...e, [qid]: null }));
    for (const file of files) {
      setPhotoBusy((b) => ({ ...b, [qid]: (b[qid] ?? 0) + 1 }));
      try {
        const done = await uploadService.upload(file, 'ANSWER_PAGE');
        const url = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : undefined;
        if (url) objectUrls.current.set(done.fileId, url);
        const cur = localsRef.current[qid] ?? blank;
        update(qid, { photos: [...cur.photos, { fileId: done.fileId, url }] });
      } catch (e) {
        setPhotoError((er) => ({ ...er, [qid]: (e as Error).message || 'That photo could not be uploaded.' }));
      } finally {
        setPhotoBusy((b) => ({ ...b, [qid]: Math.max(0, (b[qid] ?? 1) - 1) }));
      }
    }
  }

  function removePhoto(qid: string, fileId: string) {
    const u = objectUrls.current.get(fileId);
    if (u) {
      URL.revokeObjectURL?.(u);
      objectUrls.current.delete(fileId);
    }
    const cur = localsRef.current[qid] ?? blank;
    update(qid, { photos: cur.photos.filter((x) => x.fileId !== fileId) });
  }

  async function finish() {
    setFinishError(null);
    for (const qid of Object.keys(localsRef.current)) commitPng(qid);
    const ok = await autosave.flush();
    if (!ok) {
      setFinishError(
        autosave.conflictQuestionId
          ? 'An answer changed in another tab, so we have not started marking. Choose which version to keep above, then try again.'
          : 'Some answers are not saved yet, so we have not started marking. Fix the message above and try again.'
      );
      return;
    }
    setFinishing(true);
  }

  const toggleLetterKeys = (on: boolean) => {
    setLetterKeys(on);
    try {
      localStorage.setItem(LETTER_KEYS, on ? '1' : '0');
    } catch {
      /* ignore */
    }
  };

  if (loading && !data) return <Frame v2={v2}><div className={ui.page} role="status">Loading your workspace…</div></Frame>;
  if (error || !data) {
    return (
      <Frame v2={v2}><div className={ui.page}>
        <p className={ui.alertError} role="alert">{error ?? 'We could not open this paper.'}</p>
        <Link href="/my-papers" className={ui.btnLink}>Back to my uploads</Link>
      </div></Frame>
    );
  }
  if (LOCKED.has(String(data.paper.status)) || autosave.locked) {
    const jobId = data.paper.latestJobId;
    return (
      <Frame v2={v2}><div className={ui.page}>
        <div role="alert" className={ui.alertWarn}>
          <p className="font-semibold">This paper has already been sent for marking</p>
          <p>Your answers can no longer be changed. You can follow the marking or see the result.</p>
        </div>
        <p className="mt-t-sm flex flex-wrap gap-t-md">
          {jobId && <Link href={`/jobs/${jobId}`} className={ui.btnPrimary}>Go to the marking page</Link>}
          <Link href={`/my-papers/${paperId}`} className={ui.btnSecondary}>Back to the paper</Link>
        </p>
      </div></Frame>
    );
  }
  if (!locals || !activeId || questions.length === 0) {
    return (
      <Frame v2={v2}><div className={ui.page}>
        <p className={ui.muted}>This paper has no questions yet.</p>
        <Link href={`/my-papers/${paperId}`} className={ui.btnLink}>Back to the paper</Link>
      </div></Frame>
    );
  }

  const q = questions.find((x) => x.id === activeId) ?? questions[0];
  const local = locals[q.id!] ?? blank;
  const answered = new Set(questions.filter((x) => hasContent(locals[x.id!] ?? blank)).map((x) => x.id!));
  const idx = questions.findIndex((x) => x.id === q.id);
  const hasScheme = (data.paper.files ?? []).some((f) => f.role === 'MARK_SCHEME');
  const st = autosave.status;
  const conflictQ = questions.find((x) => x.id === autosave.conflictQuestionId);
  const bigInk = local.mode === 'STYLUS' && local.strokesJson.length >= STROKES_WARN_BYTES;
  const photoUrlFor = (id: string) => {
    const u = urls.urlFor(id);
    return u ? resolveFileUrl(u) : undefined;
  };

  if (v2) {
    return (
      <>
        <WorkspaceLayoutV2
          paperId={paperId}
          title={data.paper.title}
          questions={questions}
          question={q}
          index={idx}
          answered={answered}
          onSelect={select}
          onStep={step}
          mode={local.mode}
          onMode={(mode) => update(q.id!, { mode })}
          padKey={`${q.id}:${epochs[q.id!] ?? 0}`}
          strokesJson={local.strokesJson}
          onStrokes={(strokesJson) => update(q.id!, { strokesJson })}
          text={local.text}
          onText={(text) => update(q.id!, { text })}
          photos={local.photos}
          photoBusy={photoBusy[q.id!] ?? 0}
          photoError={photoError[q.id!] ?? null}
          onAddPhotos={(files) => void addPhotos(q.id!, files)}
          onRemovePhoto={(fileId) => removePhoto(q.id!, fileId)}
          photoUrlFor={photoUrlFor}
          onPhotoImageError={(id) => void urls.refresh(id)}
          files={data.paper.files ?? []}
          urls={urls}
          status={st}
          errorMessage={autosave.errorMessage}
          onRetry={() => void autosave.retry()}
          sessionExpired={autosave.sessionExpired}
          conflict={
            autosave.conflictQuestionId
              ? { label: conflictQ ? questionLabel(conflictQ) : '', count: autosave.conflictQuestionIds.length, onKeepMine: () => void autosave.keepMine(), onTakeTheirs: autosave.takeTheirs }
              : null
          }
          bigInk={bigInk}
          finishError={finishError}
          onFinish={() => void finish()}
          onSheet={data.paper.status === 'READY' ? () => setSheeting(true) : undefined}
          letterKeys={letterKeys}
          onLetterKeys={toggleLetterKeys}
        />
        {finishing && (
          <FinishDialog paperId={paperId} answered={answered.size} total={questions.length} hasSchemeFiles={hasScheme} bundlePaper={data.paper.bundlePaper} onClose={() => setFinishing(false)} />
        )}
        {sheeting && (
          <ModalShell labelledBy="script-h" onClose={() => setSheeting(false)} className={`${ui.card} max-h-[90dvh] w-full max-w-lg overflow-y-auto`}>
            {/* the answers it fills in are loaded fresh, so what is on screen is what will be marked */}
            <AnswerScriptCard paperId={paperId} onDone={() => window.location.reload()} />
            <button type="button" className={`${ui.btnSecondary} mt-t-sm`} onClick={() => setSheeting(false)}>Close</button>
          </ModalShell>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-[96rem] px-t-sm py-t-md">
      <div className="mb-t-sm flex flex-wrap items-center gap-t-sm">
        <Link href={`/my-papers/${paperId}`} className={ui.btnLink}>Back to the paper</Link>
        <h1 className="min-w-0 break-words text-step-1 font-semibold text-ink">{data.paper.title}</h1>
        <p className="ml-auto text-step--1 text-ink-soft" role="status" aria-live="polite" data-testid="save-status">
          {st === 'saving' && 'Saving…'}
          {st === 'saved' && 'Saved'}
          {st === 'dirty' && 'Unsaved changes'}
          {st === 'failed' && (
            <>
              Failed to save. {autosave.errorMessage}{' '}
              <button type="button" className={ui.btnLink} onClick={() => void autosave.retry()}>Failed - retry</button>
            </>
          )}
        </p>
      </div>

      {autosave.sessionExpired && (
        <div role="alert" className={`${ui.alertWarn} mb-t-sm`}>
          <p className="font-semibold">Your session has ended</p>
          <p>Your answers are still on this page and nothing is lost. Sign in again in a new tab, then come back here and press Retry.</p>
          <div className="mt-t-xs flex flex-wrap gap-t-xs">
            <a href="/login" target="_blank" rel="noreferrer" className={ui.btnPrimary}>Sign in (opens a new tab)</a>
            <button type="button" className={ui.btnSecondary} onClick={() => void autosave.retry()}>Retry saving</button>
          </div>
        </div>
      )}

      {autosave.conflictQuestionId && (
        <div role="alert" className={`${ui.alertWarn} mb-t-sm`}>
          <p className="font-semibold">This answer changed in another tab</p>
          <p>
            {conflictQ ? `Question ${questionLabel(conflictQ)}. ` : ''}
            {autosave.conflictQuestionIds.length > 1 ? `${autosave.conflictQuestionIds.length} answers need a choice, one at a time. ` : ''}
            Your version is still here and has not been lost. Choose which one to keep.
          </p>
          <div className="mt-t-xs flex flex-wrap gap-t-xs">
            <button type="button" className={ui.btnPrimary} onClick={() => void autosave.keepMine()}>Use mine</button>
            <button type="button" className={ui.btnSecondary} onClick={autosave.takeTheirs}>Use theirs</button>
          </div>
        </div>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-t-sm md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[12rem_minmax(0,1fr)_minmax(0,1.3fr)]">
        <QuestionList questions={questions} activeId={q.id!} answered={answered} onSelect={select} />
        <PaperViewer question={q} files={data.paper.files ?? []} urls={urls} />
        <section aria-label="Answer pad" className={`${ui.card} min-w-0 md:col-start-2 lg:col-start-3`}>
          <div role="group" aria-label="Answer mode" className="mb-t-sm flex flex-wrap items-center gap-t-xs">
            {MODES.map((m) => (
              <button key={m.mode} type="button" className={modeBtn} aria-pressed={local.mode === m.mode} onClick={() => update(q.id!, { mode: m.mode })}>
                {m.label}
              </button>
            ))}
          </div>
          {local.mode === 'STYLUS' && (
            <PenCanvas
              key={`${q.id}:${epochs[q.id!] ?? 0}`}
              initialStrokesJson={local.strokesJson}
              onChange={(c) => update(q.id!, { strokesJson: c.strokesJson })}
            />
          )}
          {bigInk && (
            <p className={`${ui.alertWarn} mt-t-xs`} role="status">
              This page is very full and may soon be too big to save. Use Clear on part of it, or switch to Photo and attach a picture of the rest.
            </p>
          )}
          {local.mode === 'PHOTO' && (
            <PhotoAttach
              key={q.id}
              photos={local.photos}
              busy={photoBusy[q.id!] ?? 0}
              error={photoError[q.id!] ?? null}
              onAdd={(files) => void addPhotos(q.id!, files)}
              onRemove={(fileId) => removePhoto(q.id!, fileId)}
              urlFor={photoUrlFor}
              onImageError={(id) => void urls.refresh(id)}
            />
          )}
          {local.mode === 'TYPED' && <TypedAnswer value={local.text} onChange={(text) => update(q.id!, { text })} />}

          <div className="mt-t-md flex flex-wrap items-center gap-t-xs">
            <button type="button" className={ui.btnSecondary} onClick={() => step(-1)} disabled={idx === 0}>Previous</button>
            <button type="button" className={ui.btnPrimary} onClick={() => step(1)} disabled={idx === questions.length - 1}>Next question</button>
            <button type="button" className={`${ui.btnSecondary} sm:ml-auto`} onClick={() => void finish()}>Finish and check</button>
          </div>
          {finishError && <p className={`${ui.alertError} mt-t-xs`} role="alert">{finishError}</p>}
          <p className={`${ui.muted} mt-t-xs`}>
            Shortcut: Alt + Up or Down arrow changes question. Question {questionLabel(q)} of {questions.length}.
          </p>
          <label className={`${ui.muted} mt-t-2xs flex min-h-[2.75rem] items-center gap-t-xs`}>
            <input type="checkbox" checked={letterKeys} onChange={(e) => toggleLetterKeys(e.target.checked)} />
            Also use the letters j (next) and k (previous) as shortcuts
          </label>
        </section>
      </div>

      {finishing && (
        <FinishDialog paperId={paperId} answered={answered.size} total={questions.length} hasSchemeFiles={hasScheme} bundlePaper={data.paper.bundlePaper} onClose={() => setFinishing(false)} />
      )}
    </div>
  );
}
