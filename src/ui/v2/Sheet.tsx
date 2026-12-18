'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './IconButton';
import { Icon } from './icons';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Open sheets, the one on top last: only it answers the keyboard. */
const openSheets: object[] = [];

/**
 * Modal bottom sheet: focus moves in, Tab is trapped, Esc and the scrim close it, focus returns to the opener.
 * With {@code centered} it is a dialog in the middle of the screen from tablet width up.
 */
export function Sheet({ open, onClose, title, children, centered = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; centered?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const me = {};
    openSheets.push(me);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (openSheets[openSheets.length - 1] !== me) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openSheets.splice(openSheets.indexOf(me), 1);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className={`v2-portal fixed inset-0 z-50 flex items-end justify-center ${centered ? 'sm:items-center sm:p-4' : ''}`} data-testid="sheet">
      <div className="v2-sheet-scrim absolute inset-0 bg-ink/40" aria-hidden="true" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`v2-sheet-panel relative flex w-full max-w-[40rem] flex-col rounded-t-xl border border-line bg-surface-raised text-ink shadow-t-2 ${centered ? 'max-h-[92dvh] max-sm:!rounded-b-none sm:rounded-xl' : 'max-h-[85dvh] !rounded-b-none'}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2">
          <h2 id={titleId} className="font-serif text-step-1 font-semibold">
            {title}
          </h2>
          <IconButton label="Close" icon={<Icon name="close" />} onClick={onClose} />
        </div>
        <div className="min-h-0 overflow-y-auto p-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
