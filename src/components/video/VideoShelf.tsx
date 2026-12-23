'use client';

import { useState } from 'react';
import { explanationService, type Explanation, type VideoItem } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import { Sheet } from '@/ui/v2/Sheet';
import { serverDate } from '@/utils/serverTime';
import ExplanationPlayer from './ExplanationPlayer';

/**
 * Every video made from a notepad, side by side so none is lost when another is made. Scroll sideways; press a card
 * to watch it. Each can be renamed or deleted (after a question).
 */
export default function VideoShelf({ items, onChanged }: { items: VideoItem[]; onChanged: () => void }) {
  const [playing, setPlaying] = useState<Explanation | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (items.length === 0) return null;

  const watch = (id: string) => {
    setError('');
    explanationService.get(id).then(setPlaying, () => setError('Could not open that video. Please try again.'));
  };
  const saveName = async (id: string) => {
    try {
      await explanationService.rename(id, name);
      setRenaming(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not rename the video.');
    }
  };
  const remove = async (id: string) => {
    try {
      await explanationService.remove(id);
      setDeleting(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the video.');
    }
  };

  return (
    <section aria-label="Your videos" className="flex flex-col gap-2">
      <h3 className="m-0 font-serif text-step-1 font-semibold text-ink">Your videos ({items.length})</h3>
      <ul className="m-0 flex list-none snap-x gap-3 overflow-x-auto p-0 pb-2" aria-label="Videos made from this notepad, scroll sideways">
        {items.map((v) => (
          <li key={v.id} className="flex w-60 shrink-0 snap-start flex-col gap-2 rounded-lg border border-line bg-surface-raised p-3">
            {renaming === v.id ? (
              <div className="flex flex-col gap-2">
                <input aria-label="Video name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="v2-focus min-h-[44px] w-full rounded-md border border-line bg-surface px-3 text-step-0 text-ink" />
                <div className="flex gap-2">
                  <Button onClick={() => saveName(v.id)}>Save name</Button>
                  <Button variant="secondary" onClick={() => setRenaming(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <p className="m-0 line-clamp-2 min-h-[3rem] font-semibold text-ink">{v.title}</p>
                <p className="m-0 text-step--1 text-ink-soft">
                  {serverDate(v.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                  {v.creditsCharged !== undefined ? ` · ${v.creditsCharged} credits` : ''}
                </p>
                <Button onClick={() => watch(v.id)}>Watch {v.title}</Button>
                {deleting === v.id ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-step-0 text-ink">Delete this video? You cannot get the credits back.</span>
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => remove(v.id)}>Delete video</Button>
                      <Button variant="secondary" onClick={() => setDeleting(null)}>Keep it</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => { setName(v.title); setRenaming(v.id); }}>Rename</Button>
                    <Button variant="secondary" onClick={() => setDeleting(v.id)}>Delete</Button>
                  </div>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {error ? <p role="alert" className="m-0 text-step-0 text-negative">{error}</p> : null}
      <Sheet open={playing !== null} onClose={() => setPlaying(null)} title="Your video" centered>
        {playing ? <ExplanationPlayer explanation={playing} /> : null}
      </Sheet>
    </section>
  );
}
