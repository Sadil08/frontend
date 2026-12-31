'use client';

import { useState } from 'react';
import { ui } from '@/components/mypapers/ui';
import type { CommunityImage } from '@/services/communityService';

/** Server times are UTC without a zone mark. */
export function when(iso: string): string {
  const d = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function Tags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <ul className="mt-t-xs flex list-none flex-wrap gap-t-2xs p-0" aria-label="Tags">
      {tags.map((t) => <li key={t} className="break-all rounded-t-md border border-line bg-surface-sunken px-t-xs py-t-2xs text-step--1 text-ink-soft">{t}</li>)}
    </ul>
  );
}

export function Pictures({ images, what }: { images: CommunityImage[]; what: string }) {
  if (!images.length) return null;
  return (
    <ul className="mt-t-sm list-none space-y-t-sm p-0">
      {images.map((img, i) => (
        <li key={img.id}>
          <a href={img.url} target="_blank" rel="noopener noreferrer" className="v2-focus block" aria-label={`Open ${what} picture ${i + 1} full size`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={`${what} picture ${i + 1}`} loading="lazy" className="max-h-[24rem] max-w-full rounded-t-md border border-line bg-white" />
          </a>
        </li>
      ))}
    </ul>
  );
}

const small = 'v2-focus inline-flex min-h-[44px] items-center rounded-t-md px-t-xs text-step--1 font-medium text-ink-soft hover:bg-surface-sunken hover:text-ink';

/** Delete and report are both two presses: the first opens the question, the second does it. */
export function PostActions({ what, canDelete, canReport, onDelete, onReport }: {
  what: string; canDelete: boolean; canReport: boolean; onDelete: () => Promise<void>; onReport: (reason: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'idle' | 'delete' | 'report' | 'reported'>('idle');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>, next: 'idle' | 'reported') => {
    setBusy(true);
    try {
      await action();
      setMode(next);
    } catch {
      /* the page shows the reason */
    } finally {
      setBusy(false);
    }
  };
  if (mode === 'delete') {
    return (
      <span className="flex flex-wrap items-center gap-t-xs" role="group" aria-label={`Delete ${what}`}>
        <span className="text-step--1 text-ink">{what === 'question' ? 'Delete this question and all its answers?' : `Delete this ${what}?`}</span>
        <button type="button" className={ui.btnDanger} disabled={busy} onClick={() => run(onDelete, 'idle')}>Yes, delete</button>
        <button type="button" className={ui.btnSecondary} onClick={() => setMode('idle')}>Keep</button>
      </span>
    );
  }
  if (mode === 'report') {
    return (
      <form className="flex w-full flex-wrap items-center gap-t-xs" onSubmit={(e) => { e.preventDefault(); void run(() => onReport(reason), 'reported'); }}>
        <input className={`${ui.input} max-w-xs`} aria-label="What is wrong?" placeholder="What is wrong? (optional)" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="submit" className={ui.btnSecondary} disabled={busy}>Send report</button>
        <button type="button" className={small} onClick={() => setMode('idle')}>Cancel</button>
      </form>
    );
  }
  return (
    <span className="flex items-center gap-t-2xs">
      {canReport && (mode === 'reported' ? <span role="status" className={ui.muted}>Reported. Thank you.</span>
        : <button type="button" className={small} onClick={() => setMode('report')}>Report</button>)}
      {canDelete && <button type="button" className={small} onClick={() => setMode('delete')}>Delete</button>}
    </span>
  );
}
