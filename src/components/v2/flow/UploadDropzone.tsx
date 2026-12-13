'use client';

import { useId, useRef, useState, type DragEvent } from 'react';
import { cx } from '@/ui/v2/cx';
import { Button } from '@/ui/v2/Button';
import { Icon } from '@/ui/v2/icons';
import type { UploadKind } from '@/types/marking';
import { formatBytes, useUploadQueue, type QueueItem, type UploadFn } from './uploadQueue';

export interface UploadDropzoneProps {
  kind: UploadKind;
  label: string;
  hint: string;
  required?: boolean;
  /** show the camera tile (question papers and answers: yes; scheme: also yes, a scheme can be photographed) */
  camera?: boolean;
  onChange: (s: { fileIds: string[]; uploading: boolean }) => void;
  upload?: UploadFn;
}

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

/**
 * Upload area: a camera tile and a choose-or-drop tile (camera first on a phone, drop first from tablet width), then one
 * tile per file with a page thumbnail, a determinate progress bar, a legibility warning for small photos, and retry/remove.
 */
export default function UploadDropzone({ kind, label, hint, required, camera = true, onChange, upload }: UploadDropzoneProps) {
  const { items, add, retry, remove } = useUploadQueue(kind, onChange, upload);
  const fileInput = useRef<HTMLInputElement>(null);
  const camInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hid = useId();

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) add(e.dataTransfer.files);
  };

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={`${hid}-hint`}>
      <legend className="mb-1 p-0 font-serif text-step-1 font-semibold text-ink">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
        {required ? <span className="v2-sr-only"> (required)</span> : null}
      </legend>
      <p id={`${hid}-hint`} className="mb-3 text-step--1 text-ink-soft">{hint}</p>

      <div className="flex flex-col gap-3 md:flex-row">
        <div
          data-testid="dropzone"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            'order-2 flex min-h-[132px] flex-1 flex-col items-center justify-center gap-2 rounded-t-lg border-2 border-dashed p-4 text-center md:order-1',
            dragging ? 'border-accent bg-accent-soft' : 'border-line-strong bg-surface-sunken',
          )}
        >
          <p className="text-step-0 text-ink">{dragging ? 'Drop to add' : 'Drag files here, or'}</p>
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            <Icon name="doc" size={20} />
            Choose files
          </Button>
          <input ref={fileInput} type="file" multiple accept={ACCEPT} tabIndex={-1} aria-hidden="true" className="hidden" data-testid="file-input" onChange={(e) => { if (e.target.files?.length) add(e.target.files); e.target.value = ''; }} />
        </div>
        {camera ? (
          <div className="order-1 flex min-h-[132px] flex-col items-center justify-center gap-2 rounded-t-lg border border-line-strong bg-surface-raised p-4 text-center md:order-2 md:w-56">
            <p className="text-step--1 text-ink-soft">Photograph your pages</p>
            <Button variant="primary" onClick={() => camInput.current?.click()}>
              <Icon name="pen" size={20} />
              Take photos
            </Button>
            <input ref={camInput} type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true" className="hidden" data-testid="camera-input" onChange={(e) => { if (e.target.files?.length) add(e.target.files); e.target.value = ''; }} />
          </div>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0" aria-label={`${label}: files`}>
          {items.map((i, n) => (
            <FileTile key={i.key} item={i} index={n + 1} onRetry={() => retry(i.key)} onRemove={() => remove(i.key)} />
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}

function FileTile({ item: i, index, onRetry, onRemove }: { item: QueueItem; index: number; onRetry: () => void; onRemove: () => void }) {
  return (
    <li className="flex items-start gap-3 rounded-t-md border border-line bg-surface-raised p-2" data-status={i.status}>
      <div className="grid h-[72px] w-14 shrink-0 place-items-center overflow-hidden rounded-t-sm border border-line bg-paper">
        {i.preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={i.preview} alt={`Page ${index} preview`} className="h-full w-full object-cover" />
        ) : (
          <Icon name="doc" size={24} className="text-ink-soft" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-step-0 font-semibold text-ink">{i.file.name}</p>
        <p className="text-step--1 text-ink-soft">{i.file.size ? formatBytes(i.file.size) : ''}</p>
        {i.status === 'queued' ? <p className="text-step--1 text-ink-soft">Waiting&hellip;</p> : null}
        {i.status === 'uploading' ? (
          <div className="mt-1">
            <div role="progressbar" aria-label={`Uploading ${i.file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={i.percent} className="h-2 overflow-hidden rounded-t-pill bg-surface-sunken">
              <div className="h-full bg-accent" style={{ width: `${i.percent}%` }} />
            </div>
            <p className="mt-0.5 text-step--1 text-ink-soft">Uploading {i.percent}%</p>
          </div>
        ) : null}
        {i.status === 'done' ? (
          <p className="inline-flex items-center gap-1 text-step--1 font-semibold text-positive"><Icon name="tick" size={14} strokeWidth={3} />Uploaded</p>
        ) : null}
        {i.status === 'error' ? (
          <p role="alert" className="inline-flex items-start gap-1 text-step--1 font-semibold text-pen"><Icon name="cross" size={14} strokeWidth={3} className="mt-1 shrink-0" /><span>{i.error}</span></p>
        ) : null}
        {i.lowRes && i.status !== 'error' ? (
          <p className="mt-1 inline-flex items-start gap-1 text-step--1 text-caution"><Icon name="alert" size={14} strokeWidth={3} className="mt-1 shrink-0" /><span><span className="font-semibold">Small photo.</span> Writing may be hard to read. Retake it closer or in better light if you can.</span></p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col items-end">
        {i.status === 'error' && i.file.size > 0 ? (
          <Button variant="quiet" onClick={onRetry}>Retry<span className="v2-sr-only"> {i.file.name}</span></Button>
        ) : null}
        <Button variant="quiet" onClick={onRemove}>Remove<span className="v2-sr-only"> {i.file.name}</span></Button>
      </div>
    </li>
  );
}
