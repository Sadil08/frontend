'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import { Button } from '@/ui/v2/Button';
import { bigEnough, fromDrag, nudge, sourceFor, whole, type Point, type Rect, type Size } from './cropMath';

const STEP = 10;

/** Draws the chosen part of the picture onto a canvas and returns it as a JPEG file. */
export async function cropToFile(img: HTMLImageElement, rect: Rect, shown: Size): Promise<File> {
  const s = sourceFor(rect, shown, { w: img.naturalWidth, h: img.naturalHeight });
  const canvas = document.createElement('canvas');
  canvas.width = s.ow;
  canvas.height = s.oh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, s.ow, s.oh);
  ctx.drawImage(img, s.sx, s.sy, s.sw, s.sh, 0, 0, s.ow, s.oh);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.9));
  if (!blob) throw new Error('no picture');
  return new File([blob], 'crop.jpg', { type: 'image/jpeg' });
}

/**
 * Drag over the part you want (a finger or a pen works too), or use the arrow keys. Nothing leaves the device until
 * "Use this part" is pressed, and then only the chosen part is sent, never the whole page.
 */
export default function CropTool({ src, onCrop, onCancel }: { src: string; onCrop: (file: File) => void; onCancel: () => void }) {
  const { t } = useI18n();
  const img = useRef<HTMLImageElement>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [shown, setShown] = useState<Size>({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const start = useRef<Point | null>(null);

  const measure = useCallback(() => {
    const el = img.current;
    if (el) setShown({ w: el.clientWidth, h: el.clientHeight });
  }, []);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const at = (e: React.PointerEvent): Point => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    start.current = at(e);
    setRect({ ...start.current, w: 0, h: 0 });
  };
  const moveTo = (e: React.PointerEvent) => {
    if (start.current) setRect(fromDrag(start.current, at(e), shown));
  };
  const up = () => {
    start.current = null;
  };
  const key = (e: React.KeyboardEvent) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] };
    if (!d[e.key]) return;
    e.preventDefault();
    const r = rect ?? whole(shown);
    setRect(nudge(r, shown, d[e.key][0], d[e.key][1], e.shiftKey));
  };

  const use = async () => {
    if (!img.current || !bigEnough(rect)) return;
    setBusy(true);
    setFailed(false);
    try {
      onCrop(await cropToFile(img.current, rect, shown));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="m-0 text-step-0 text-ink">{t('crop.help')}</p>
      <div
        role="group"
        tabIndex={0}
        aria-label={t('crop.area')}
        aria-describedby="crop-keys"
        onKeyDown={key}
        onPointerDown={down}
        onPointerMove={moveTo}
        onPointerUp={up}
        onPointerCancel={up}
        className="v2-focus relative mx-auto w-fit max-w-full select-none overflow-hidden rounded-t-md border border-line"
        style={{ touchAction: 'none' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={img} src={src} alt="" draggable={false} crossOrigin="anonymous" onLoad={() => { measure(); setLoaded(true); }} onError={() => setFailed(true)} className="block max-h-[70vh] max-w-full" />
        {rect && rect.w > 0 ? (
          <div data-testid="crop-rect" className="pointer-events-none absolute border-2 border-accent" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)' }} />
        ) : null}
      </div>
      <p id="crop-keys" className="m-0 text-step--1 text-ink-soft">{t('crop.keys')}</p>
      {failed ? <p role="alert" className="m-0 text-step-0 text-negative">{t('crop.failed')}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={!loaded || busy || !bigEnough(rect)} onClick={use}>{busy ? t('crop.working') : t('crop.use')}</Button>
        <Button variant="secondary" disabled={!loaded || busy} onClick={() => setRect(whole(shown))}>{t('crop.all')}</Button>
        <Button variant="secondary" disabled={busy} onClick={onCancel}>{t('notes.close')}</Button>
      </div>
    </div>
  );
}
