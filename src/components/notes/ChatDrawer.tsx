'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/ui/v2/Button';

/**
 * The AI panel for a notepad slides in from the right over the page, so the notepad keeps its full width. The panel
 * stays mounted while closed, so a question being typed and the whole conversation are still there when it reopens.
 * It does not lock the page: you can keep writing while it is open.
 */
export default function ChatDrawer({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const was = useRef(false);

  useEffect(() => {
    if (open) closeButton.current?.focus();
    else if (was.current) opener.current?.focus();
    was.current = open;
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      {open ? null : (
        <button
          ref={opener}
          type="button"
          aria-expanded={false}
          aria-controls="note-ai-panel"
          onClick={() => setOpen(true)}
          className="v2-focus fixed bottom-5 right-5 z-30 inline-flex min-h-[52px] items-center rounded-full bg-accent px-6 font-semibold text-accent-on shadow-lg print:hidden"
        >
          Ask AI about this notepad
        </button>
      )}
      <aside
        id="note-ai-panel"
        aria-label="Ask AI about this notepad"
        aria-hidden={!open}
        // React 18 only passes inert through as a string; an empty string is the attribute switched on
        inert={open ? undefined : ('' as unknown as boolean)}
        className={`fixed inset-y-0 right-0 z-40 flex w-[min(30rem,94vw)] flex-col gap-3 overflow-y-auto border-l border-line bg-surface-raised p-4 shadow-xl transition-transform duration-200 print:hidden ${open ? 'translate-x-0' : 'invisible translate-x-full'}`}
      >
        <div className="flex justify-end">
          <Button ref={closeButton} variant="secondary" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
        {children}
      </aside>
    </>
  );
}
