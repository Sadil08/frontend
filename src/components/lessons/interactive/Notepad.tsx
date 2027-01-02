'use client';

import { useState } from 'react';
import WritingPad from './WritingPad';

/** Space for working under a question that is checked by the page, not marked. Stays on this device. */
export default function Notepad({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="w-full text-left">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="v2-focus min-h-[44px] text-step-0 font-semibold text-accent underline">
        {open ? 'Hide my working' : 'Work it out here first'}
      </button>
      {open && (
        <div className="mt-2">
          <WritingPad storageKey={`scratch:${id}`} startHeight={320} />
          <p className="mt-1 text-step--1 text-ink-soft">This notepad is not marked and stays on this device.</p>
        </div>
      )}
    </div>
  );
}
