'use client';

import { useEffect, useRef, useState } from 'react';
import PenCanvas from '@/components/workspace/PenCanvas';
import { Button, SegmentedControl } from '@/ui/v2';

export type RetryMode = 'pad' | 'photo' | 'type';

/**
 * Where a student has another go at a question in the notebook: the writing pad first, then a photo of paper work,
 * then typing. Nothing here is uploaded or saved; the student decides whether they got it.
 */
export default function RetryAttempt({ text, onText }: { text: string; onText: (t: string) => void }) {
  const [mode, setMode] = useState<RetryMode>('pad');
  const [photo, setPhoto] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  function pick(file: File | undefined) {
    if (!file) return;
    setPhoto((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
  }

  return (
    <div className="flex flex-col gap-2" data-testid="retry-attempt">
      <SegmentedControl<RetryMode>
        label="How will you answer"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'pad', label: 'Write on the pad' },
          { value: 'photo', label: 'Take a photo' },
          { value: 'type', label: 'Type' },
        ]}
      />
      {mode === 'pad' ? (
        <div data-testid="retry-pad">
          <PenCanvas height={320} />
        </div>
      ) : null}
      {mode === 'photo' ? (
        <div className="flex flex-col gap-2" data-testid="retry-photo">
          <input ref={input} type="file" accept="image/*" capture="environment" className="v2-sr-only" aria-label="Photo of your working" onChange={(e) => pick(e.target.files?.[0])} />
          <div>
            <Button variant="secondary" onClick={() => input.current?.click()}>
              {photo ? 'Use a different photo' : 'Take or choose a photo'}
            </Button>
          </div>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="Your working" className="max-h-[24rem] w-full rounded-t-md border border-line object-contain" />
          ) : null}
        </div>
      ) : null}
      {mode === 'type' ? (
        <label className="flex flex-col gap-1 font-semibold">
          Type your working here
          <textarea
            value={text}
            onChange={(e) => onText(e.target.value)}
            className="v2-focus min-h-[7rem] w-full rounded-t-sm border border-line-strong bg-surface-sunken p-3 text-[16px] font-normal text-ink"
          />
        </label>
      ) : null}
      <span className="text-step--1 text-ink-soft">Your attempt is not saved or marked. You decide whether you got it.</span>
    </div>
  );
}
