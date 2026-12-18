'use client';

import { ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

interface Props {
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Modal dialog behaviour in one place: rendered in a portal, the rest of the page is made `inert` (no focus, no
 * clicks, no shortcuts), Tab is trapped inside, Escape closes, page scroll is locked, and focus goes back to the
 * element that opened it. The first focusable element (or one that already took focus) starts focused.
 */
export default function ModalShell({ labelledBy, onClose, children, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement | null>(null);
  if (typeof document !== 'undefined' && !host.current) {
    host.current = document.createElement('div');
    host.current.setAttribute('data-modal-host', '');
  }
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = host.current!;
    const opener = document.activeElement as HTMLElement | null;
    document.body.appendChild(el);
    const inerted: HTMLElement[] = [];
    for (const child of Array.from(document.body.children)) {
      if (child !== el && child instanceof HTMLElement && !child.hasAttribute('inert')) {
        child.setAttribute('inert', '');
        inerted.push(child);
      }
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusables = () => Array.from(box.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (!box.current?.contains(document.activeElement)) (focusables()[0] ?? box.current)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !box.current?.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !box.current?.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      inerted.forEach((n) => n.removeAttribute('inert'));
      document.body.style.overflow = prevOverflow;
      el.remove();
      opener?.focus?.();
    };
  }, []);

  if (!host.current) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink/40 p-t-md">
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} className={className}>
        {children}
      </div>
    </div>,
    host.current
  );
}
