'use client';

import { useEffect, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { deserialise } from '@/components/workspace/strokes';
import { renderStrokesToBlob } from '@/components/workspace/drawing';
import { uploadService } from '@/services/uploadService';
import type { NoteBlock } from '@/services/noteService';
import { pagesOf, pageTitle } from './notePages';

/** Handwriting as a picture (dark ink on white), so the print needs no live canvas. */
function InkPicture({ json }: { json: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    const doc = deserialise(json);
    if (!doc.strokes.length) return;
    renderStrokesToBlob(doc.strokes, doc.width || 640, doc.height || 360).then((b) => {
      if (live && b) setSrc(URL.createObjectURL(b));
    });
    return () => { live = false; };
  }, [json]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="Handwriting" className="max-w-full" /> : null;
}

/** A pasted photo, fetched with a fresh signed address. */
function PhotoPicture({ fileId, caption }: { fileId: string; caption: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    uploadService.getUrl(fileId).then((u) => live && setSrc(u.url), () => undefined);
    return () => { live = false; };
  }, [fileId]);
  return (
    <figure className="m-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={caption || 'Photo'} className="max-w-full" /> : null}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  );
}

function Part({ b }: { b: NoteBlock }) {
  if (b.type === 'TEXT') return <div className="break-words"><MathText text={b.text} /></div>;
  if (b.type === 'INK') return <InkPicture json={b.strokesJson} />;
  if (b.type === 'QUESTION') return <div className="break-words font-semibold">{b.label ? `${b.label}. ` : ''}<MathText text={b.text ?? ''} /></div>;
  if (b.type === 'IMAGE') return <PhotoPicture fileId={b.fileId} caption={b.caption} />;
  return null;
}

/** Every page of the notepad laid out one after another. Only shown when printing (or saving as PDF). */
export default function NotePrint({ title, blocks }: { title: string; blocks: NoteBlock[] }) {
  const pages = pagesOf(blocks);
  return (
    <div data-testid="note-print" className="hidden print:block">
      <h1 className="font-serif text-step-3">{title || 'Notepad'}</h1>
      {pages.map((pg, n) => (
        <section key={pg.start} className="flex flex-col gap-3 py-4" style={{ breakAfter: n === pages.length - 1 ? 'auto' : 'page' }}>
          <h2 className="m-0 text-step-1">{pageTitle(pg, n)}</h2>
          {pg.top ? <Part b={pg.top} /> : null}
          {pg.body.map((b) => <Part key={b.id} b={b} />)}
        </section>
      ))}
    </div>
  );
}
