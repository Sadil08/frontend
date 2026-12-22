'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { SignedUrls } from '@/hooks/useSignedUrls';
import type { SaveStatus } from '@/hooks/useAnswerAutosave';
import type { AnswerMode, MyPaperFile, PaperQuestion } from '@/types/marking';
import { ThemeSwitch } from '@/ui/v2/AccountMenu';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { SegmentedControl } from '@/ui/v2/SegmentedControl';
import { Sheet } from '@/ui/v2/Sheet';
import { uiSettings } from '@/ui/v2/settings';
import PenCanvas, { type PadUiState, type PenCanvasHandle } from '../PenCanvas';
import type { PhotoItem } from '../PhotoAttach';
import { questionLabel } from '../QuestionList';
import { SwitchRow, ToolButton } from './controls';
import { WsIcon } from './icons';
import PaperPane from './PaperPane';
import PhotoPanel from './PhotoPanel';
import QuestionNav from './QuestionNav';
import TypedPanel from './TypedPanel';
import { useResolvedTheme, usePersisted, useVisualViewportHeight } from './viewport';
import '@/ui/v2/workspace.css';

export const WS_KEYS = { hand: 'edify.ws.hand', finger: 'edify.ws.finger', mode: 'edify.ws.mode' } as const;

export interface WorkspaceV2Props {
  paperId: string;
  title: string;
  questions: PaperQuestion[];
  question: PaperQuestion;
  index: number;
  answered: Set<string>;
  onSelect: (id: string) => void;
  onStep: (delta: number) => void;

  mode: AnswerMode;
  onMode: (m: AnswerMode) => void;
  /** remount key for the pad (question id + server epoch) */
  padKey: string;
  strokesJson: string;
  onStrokes: (json: string) => void;
  text: string;
  onText: (t: string) => void;
  photos: PhotoItem[];
  photoBusy: number;
  photoError: string | null;
  onAddPhotos: (files: File[]) => void;
  onRemovePhoto: (fileId: string) => void;
  photoUrlFor: (fileId: string) => string | undefined;
  onPhotoImageError: (fileId: string) => void;

  files: MyPaperFile[];
  urls: SignedUrls;

  status: SaveStatus;
  errorMessage: string | null;
  onRetry: () => void;
  sessionExpired: boolean;
  conflict: { label: string; count: number; onKeepMine: () => void; onTakeTheirs: () => void } | null;
  bigInk: boolean;
  finishError: string | null;
  onFinish: () => void;
  /** Opens "upload the whole answered sheet"; left out when it is not offered (paper being marked). */
  onSheet?: () => void;
  letterKeys: boolean;
  onLetterKeys: (on: boolean) => void;
}

/** Quiet save text. Never a spinner; the failure case carries its own retry. */
export function saveText(status: SaveStatus, online: boolean): string {
  if (!online) return 'Offline. Your work stays on this page and saves when you are back online.';
  switch (status) {
    case 'saving':
      return 'Saving…';
    case 'saved':
      return 'Saved';
    case 'dirty':
      return 'Unsaved changes';
    default:
      return '';
  }
}

function useOnline(): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(navigator.onLine);
    const up = () => setOn(true);
    const down = () => setOn(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return on;
}

const MODE_OPTIONS: { value: AnswerMode; label: string; icon: React.ReactNode }[] = [
  { value: 'STYLUS', label: 'Write', icon: <WsIcon name="pen" size={18} /> },
  { value: 'PHOTO', label: 'Photo', icon: <WsIcon name="camera" size={18} /> },
  { value: 'TYPED', label: 'Type', icon: <WsIcon name="keyboard" size={18} /> },
];

export default function WorkspaceLayoutV2(p: WorkspaceV2Props) {
  const padRef = useRef<PenCanvasHandle>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState<PadUiState>({ canUndo: false, canRedo: false, hasInk: false, tool: 'pen', penOnly: true, penSeen: false });
  const [padH, setPadH] = useState(360);
  const [settings, setSettings] = useState(false);
  const [ignored, setIgnored] = useState(0);
  const [hand, setHand] = usePersisted(WS_KEYS.hand, 'right');
  const [finger, setFinger] = usePersisted(WS_KEYS.finger, '0');
  const [, setLastMode] = usePersisted(WS_KEYS.mode, '');
  const theme = useResolvedTheme();
  const online = useOnline();
  const vvh = useVisualViewportHeight();
  const fingerDraws = finger === '1';

  // The pad is exactly as tall as the area the layout gives it (largest region, UI-PLAN 7.4); tall ink scrolls inside it.
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setPadH((h) => (Math.abs(h - el.clientHeight) < 1 || el.clientHeight < 120 ? h : Math.round(el.clientHeight)));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [p.mode]);

  // A hand resting on the screen while the pen writes must not press buttons (Photo, Upload whole sheet, ...).
  // Remember when the pen last touched, and which finger touches are big (a palm); drop their clicks.
  const lastPen = useRef(-Infinity);
  const palmTouches = useRef(new Set<number>());
  const notePen = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen') lastPen.current = performance.now();
  };
  const notePointer = (e: React.PointerEvent) => {
    notePen(e);
    if (e.pointerType === 'touch' && (e.width > 30 || e.height > 30 || performance.now() - lastPen.current < 1500)) {
      palmTouches.current.add(e.pointerId);
    }
  };
  const dropPalmClick = (e: React.MouseEvent) => {
    const ne = e.nativeEvent as PointerEvent;
    const touch = ne.pointerType === 'touch' || ne.pointerType === undefined;
    const recentPen = performance.now() - lastPen.current < 1500;
    const palm = ne.pointerId !== undefined && palmTouches.current.delete(ne.pointerId);
    if (touch && (palm || recentPen) && !fingerDraws) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const changeMode = (m: AnswerMode) => {
    setLastMode(m);
    p.onMode(m);
  };
  const onUi = useCallback((s: PadUiState) => setPad(s), []);
  const onIgnored = useCallback(() => setIgnored((n) => n + 1), []);
  const showFingerTip = ignored >= 2 && !pad.penSeen && !fingerDraws && p.mode === 'STYLUS';

  const onPadKey = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) padRef.current?.redo();
      else padRef.current?.undo();
    }
  };

  const st = saveText(p.status, online);
  const last = p.index === p.questions.length - 1;
  const style = (vvh ? { '--ws-vh': `${vvh}px` } : undefined) as CSSProperties | undefined;

  return (
    <div className="ws2-wrap">
      <div
        className="ws2"
        data-hand={hand === 'left' ? 'left' : 'right'}
        data-mode={p.mode}
        data-testid="workspace-v2"
        style={style}
        onPointerDownCapture={notePointer}
        onPointerMoveCapture={notePen}
        onClickCapture={dropPalmClick}
      >
        <header className="ws2-top">
          <Link href={`/my-papers/${p.paperId}`} aria-label="Back to the paper" className="v2-focus v2-state ws2-back">
            <WsIcon name="back" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="m-0 truncate font-serif text-step-1 font-semibold text-ink">{p.title}</h1>
            <p className="m-0 truncate text-step--1 text-ink-soft">
              Question {questionLabel(p.question)} of {p.questions.length}
            </p>
          </div>
          <ToolButton label="Workspace settings" icon={<WsIcon name="sliders" />} onClick={() => setSettings(true)} />
        </header>

        <div className="ws2-banners">
          {p.sessionExpired && (
            <div role="alert">
              <Callout tone="caution" title="Your session has ended">
                <p className="m-0">Your answers are still on this page and nothing is lost. Sign in again in a new tab, then come back here and press Retry.</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <a href="/login" target="_blank" rel="noreferrer" className="v2-focus inline-flex min-h-[48px] items-center rounded-t-md bg-accent px-4 font-semibold text-accent-on">
                    Sign in (opens a new tab)
                  </a>
                  <Button variant="secondary" size="lg" onClick={p.onRetry}>
                    Retry saving
                  </Button>
                </div>
              </Callout>
            </div>
          )}
          {p.conflict && (
            <div role="alert">
              <Callout tone="caution" title="This answer changed in another tab">
                <p className="m-0">
                  {p.conflict.label ? `Question ${p.conflict.label}. ` : ''}
                  {p.conflict.count > 1 ? `${p.conflict.count} answers need a choice, one at a time. ` : ''}
                  Your version is still here and has not been lost. Choose which one to keep.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="lg" onClick={p.conflict.onKeepMine}>
                    Use mine
                  </Button>
                  <Button variant="secondary" size="lg" onClick={p.conflict.onTakeTheirs}>
                    Use theirs
                  </Button>
                </div>
              </Callout>
            </div>
          )}
          {p.status === 'failed' && !p.sessionExpired && (
            <div role="alert">
              <Callout tone="pen" title="Failed to save">
                <p className="m-0">{p.errorMessage}</p>
                <div className="mt-2">
                  <Button variant="secondary" size="lg" onClick={p.onRetry}>
                    Failed - retry
                  </Button>
                </div>
              </Callout>
            </div>
          )}
        </div>

        <div className="ws2-body">
          <QuestionNav questions={p.questions} activeId={p.question.id!} answered={p.answered} onSelect={p.onSelect} />
          <PaperPane question={p.question} files={p.files} urls={p.urls} />

          <section aria-label="Answer pad" className="ws2-pad" onKeyDown={onPadKey}>
            <div className="ws2-toolbar">
              <SegmentedControl<AnswerMode> label="Answer mode" className="ws2-modes [&_button]:min-h-[48px]" options={MODE_OPTIONS} value={p.mode} onChange={changeMode} />
              {p.mode === 'STYLUS' && (
                <div role="toolbar" aria-label="Writing tools" className="ws2-tools">
                  <ToolButton label="Pen" icon={<WsIcon name="pen" />} pressed={pad.tool === 'pen'} onClick={() => padRef.current?.setTool('pen')} />
                  <ToolButton label="Eraser" icon={<WsIcon name="eraser" />} pressed={pad.tool === 'eraser'} onClick={() => padRef.current?.setTool('eraser')} />
                  <ToolButton label="Undo" title="Undo (Ctrl+Z)" icon={<WsIcon name="undo" />} disabled={!pad.canUndo} onClick={() => padRef.current?.undo()} />
                  <ToolButton label="Redo" title="Redo (Ctrl+Shift+Z)" icon={<WsIcon name="redo" />} disabled={!pad.canRedo} onClick={() => padRef.current?.redo()} />
                  <ToolButton label="Clear the pad (you can undo)" icon={<WsIcon name="trash" />} disabled={!pad.hasInk} onClick={() => padRef.current?.clear()} />
                  <ToolButton
                    label="Finger draws"
                    title="When on, a finger writes too. Off: only the pen writes and a finger scrolls."
                    icon={null}
                    text="Finger draws"
                    className="ws2-md"
                    pressed={fingerDraws}
                    onClick={() => setFinger(fingerDraws ? '0' : '1')}
                  />
                </div>
              )}
              <ToolButton
                className="ws2-theme"
                label={theme === 'night' ? 'Switch to day' : 'Switch to night'}
                icon={<WsIcon name={theme === 'night' ? 'sun' : 'moon'} />}
                onClick={() => uiSettings.setTheme(theme === 'night' ? 'day' : 'night')}
              />
            </div>

            {showFingerTip && (
              <Callout tone="info" title="Your finger scrolls this page">
                <p className="m-0">To write with your finger, turn on Finger draws.</p>
                <div className="mt-2">
                  <Button size="lg" onClick={() => setFinger('1')}>
                    Turn on Finger draws
                  </Button>
                </div>
              </Callout>
            )}

            <div ref={areaRef} className={`ws2-padarea${p.mode === 'STYLUS' ? ' v2-ruled' : ''}`} data-testid="pad-area" data-alt={p.mode !== 'STYLUS' ? 'true' : undefined}>
              {p.mode === 'STYLUS' && (
                <>
                  <PenCanvas
                    key={p.padKey}
                    ref={padRef}
                    toolbar={false}
                    height={padH}
                    inkToken="--c-student-ink"
                    penOnly={!fingerDraws}
                    mouseDraws
                    onUiState={onUi}
                    onTouchIgnored={onIgnored}
                    surfaceClassName="w-full min-w-0 max-w-full overflow-hidden"
                    initialStrokesJson={p.strokesJson}
                    onChange={(c) => p.onStrokes(c.strokesJson)}
                  />
                  {!pad.hasInk && (
                    <p className="ws2-hint" aria-hidden="true">
                      Write here with the pen. Photo and Type are above if you prefer.
                    </p>
                  )}
                </>
              )}
              {p.mode === 'PHOTO' && (
                <PhotoPanel
                  key={p.question.id}
                  photos={p.photos}
                  busy={p.photoBusy}
                  error={p.photoError}
                  onAdd={p.onAddPhotos}
                  onRemove={p.onRemovePhoto}
                  urlFor={p.photoUrlFor}
                  onImageError={p.onPhotoImageError}
                />
              )}
              {p.mode === 'TYPED' && <TypedPanel value={p.text} onChange={p.onText} />}
            </div>

            {p.bigInk && (
              <div role="status">
                <Callout tone="caution" title="This page is very full">
                  It may soon be too big to save. Use Clear on part of it, or switch to Photo and attach a picture of the rest.
                </Callout>
              </div>
            )}
            {p.finishError && (
              <div role="alert">
                <Callout tone="pen" title="Not started yet">
                  {p.finishError}
                </Callout>
              </div>
            )}

            <div className="ws2-actions">
              <p className="ws2-save" role="status" aria-live="polite" data-testid="save-status">
                {st}
              </p>
              <div className="ws2-actionbtns">
                <ToolButton label="Previous question" icon={<WsIcon name="back" />} disabled={p.index === 0} onClick={() => p.onStep(-1)} />
                <Button size="lg" className="ws2-next" disabled={last} onClick={() => p.onStep(1)}>
                  Next question
                </Button>
                {p.onSheet ? (
                  <Button size="lg" variant="quiet" onClick={p.onSheet}>
                    Upload whole sheet
                  </Button>
                ) : null}
                <Button size="lg" variant="secondary" aria-label="Finish and check" onClick={p.onFinish}>
                  Finish
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <Sheet open={settings} onClose={() => setSettings(false)} title="Workspace settings">
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <p className="m-0 text-step--1 font-semibold text-ink-soft">Appearance</p>
            <ThemeSwitch className="w-full [&_button]:min-h-[48px]" />
          </div>
          <SwitchRow id="ws2-left" label="Left-handed layout" hint="Puts the pad on the left and the question list on the right." checked={hand === 'left'} onChange={(v) => setHand(v ? 'left' : 'right')} />
          <SwitchRow id="ws2-finger" label="Finger draws" hint="For tablets without a pen. Off: only a pen writes and a finger scrolls." checked={fingerDraws} onChange={(v) => setFinger(v ? '1' : '0')} />
          <SwitchRow id="ws2-letters" label="Keyboard letters j and k" hint="Use j (next) and k (previous) as shortcuts. Alt + Up or Down always works." checked={p.letterKeys} onChange={p.onLetterKeys} />
        </div>
      </Sheet>
    </div>
  );
}
