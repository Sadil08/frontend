'use client';

import { useRef, useState } from 'react';
import PenCanvas, { type PenCanvasHandle } from '@/components/workspace/PenCanvas';
import MathText from '@/components/workspace/MathText';
import { ui } from '@/components/mypapers/ui';
import { uploadService } from '@/services/uploadService';
import { reasonOf } from '@/services/communityService';

export const MAX_PICTURES = 4;
export interface Picture { id: string; preview: string }

/**
 * Text (with $maths$), photos and a pen page. `collect` gives the final picture ids, first adding whatever is still on
 * the pen page, so writing that was never "added" is not lost when the student presses Post.
 */
export function useComposer() {
  const [text, setText] = useState('');
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [penOpen, setPenOpen] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const pad = useRef<PenCanvasHandle>(null);
  /** the pen page survives being closed and reopened */
  const strokes = useRef<string | null>(null);

  const upload = async (file: File): Promise<Picture | null> => {
    setBusy((n) => n + 1);
    try {
      const done = await uploadService.upload(file, 'COMMUNITY_IMAGE');
      const picture = { id: done.fileId, preview: URL.createObjectURL(file) };
      setPictures((list) => [...list, picture]);
      return picture;
    } catch (e) {
      setError((e as Error).message || reasonOf(e));
      return null;
    } finally {
      setBusy((n) => n - 1);
    }
  };

  const addPhotos = async (files: File[]) => {
    setError('');
    const room = MAX_PICTURES - pictures.length;
    if (files.length > room) setError(`You can add up to ${MAX_PICTURES} pictures.`);
    for (const f of files.slice(0, room)) await upload(f);
  };

  const addDrawing = async (): Promise<Picture | null> => {
    setError('');
    if (pictures.length >= MAX_PICTURES) {
      setError(`You can add up to ${MAX_PICTURES} pictures. Remove one to add your handwriting.`);
      return null;
    }
    const blob = await pad.current?.exportPng();
    if (!blob) return null;
    const picture = await upload(new File([blob], 'handwriting.png', { type: 'image/png' }));
    if (picture) {
      strokes.current = null;
      setHasInk(false);
      setPenOpen(false);
    }
    return picture;
  };

  /** null when the pen page could not be added: do not post without it */
  const collect = async (): Promise<string[] | null> => {
    const ids = pictures.map((p) => p.id);
    if (hasInk) {
      if (!penOpen) {
        setPenOpen(true);
        setError('You have writing on the pen page. Add it to your post, or clear it.');
        return null;
      }
      const drawing = await addDrawing();
      if (!drawing) return null;
      ids.push(drawing.id);
    }
    return ids;
  };

  const reset = () => {
    setText('');
    setPictures([]);
    setPenOpen(false);
    setHasInk(false);
    setError('');
    strokes.current = null;
  };

  return { text, setText, pictures, setPictures, penOpen, setPenOpen, hasInk, setHasInk, busy, error, pad, strokes, addPhotos, addDrawing, collect, reset };
}

export default function Composer({ c, label, id }: { c: ReturnType<typeof useComposer>; label: string; id: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-t-sm">
      <div>
        <label htmlFor={id} className={ui.label}>{label}</label>
        <textarea id={id} className={`${ui.input} min-h-[9rem]`} value={c.text} onChange={(e) => c.setText(e.target.value)} maxLength={5000} />
        <p className={ui.muted}>For typed maths, put it between dollar signs: $x^2 + 1$</p>
        {c.text.includes('$') && (
          <div className="mt-t-xs overflow-x-auto rounded-t-md border border-line bg-surface-sunken p-t-sm" role="group" aria-label="Preview">
            <MathText text={c.text} />
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-t-sm">
        <button type="button" className={ui.btnSecondary} onClick={() => input.current?.click()} disabled={c.pictures.length >= MAX_PICTURES}>Add a photo</button>
        <button type="button" className={ui.btnSecondary} aria-expanded={c.penOpen} onClick={() => c.setPenOpen(!c.penOpen)}>
          {c.penOpen ? 'Close the pen page' : 'Write with a pen'}
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" tabIndex={-1} aria-label="Choose photos"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            if (files.length) void c.addPhotos(files);
          }} />
      </div>
      {c.penOpen && (
        <div>
          <PenCanvas ref={c.pad} height={380} initialStrokesJson={c.strokes.current} onChange={(p) => { c.strokes.current = p.strokesJson; c.setHasInk(p.strokes.length > 0); }} />
          <button type="button" className={`${ui.btnSecondary} mt-t-xs`} onClick={() => void c.addDrawing()} disabled={!c.hasInk || c.busy > 0}>Add this page to my post</button>
        </div>
      )}
      {c.busy > 0 && <p role="status" className={ui.muted}>Uploading&hellip;</p>}
      {c.error && <p role="alert" className={ui.alertError}>{c.error}</p>}
      {c.pictures.length > 0 && (
        <ul className="flex list-none flex-wrap gap-t-sm p-0" aria-label="Pictures in your post">
          {c.pictures.map((p, i) => (
            <li key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt={`Picture ${i + 1}`} className="h-28 w-28 rounded-t-md border border-line bg-white object-contain" />
              <button type="button" className={`${ui.btnSecondary} mt-t-2xs w-full`} aria-label={`Remove picture ${i + 1}`} onClick={() => c.setPictures((l) => l.filter((x) => x.id !== p.id))}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
