'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { studyService, type StudyCatalog } from '@/services/studyService';
import Unlock from './Unlock';

/** The full lesson library. Shows nothing where the server has it switched off. */
export default function Library() {
  const [catalog, setCatalog] = useState<StudyCatalog | null>(null);
  const load = useCallback(() => { studyService.catalog().then(setCatalog); }, []);
  useEffect(load, [load]);
  if (!catalog?.enabled) return null;
  return (
    <section className="mt-10" aria-labelledby="library-h">
      <h2 id="library-h" className="font-serif text-step-3 font-bold text-ink">Full subjects</h2>
      <p className="mt-2 text-step-0 text-ink-soft">The first two lessons of each are free.</p>
      <div className="mt-5 flex flex-col gap-3">
        {catalog.subjects.map((s) => (
          <details key={s.id} className="rounded-t-lg border border-line bg-surface-raised p-4">
            <summary className="v2-focus min-h-[44px] cursor-pointer">
              <span className="block text-step--1 font-semibold text-accent">{s.exam}</span>
              <span className="font-serif text-step-2 font-bold text-ink">{s.title}</span>
              <span className="block text-step--1 text-ink-soft">{s.lessons.length} lessons{s.unlocked ? ' · unlocked' : ''}</span>
            </summary>
            <ol className="mt-3 list-none p-0">
              {s.lessons.map((l) => {
                const open = l.free || s.unlocked;
                return (
                  <li key={l.slug} className="border-t border-line">
                    {open ? (
                      <Link href={`/lessons/library/${s.id}/${l.slug}`} className="v2-focus flex min-h-[48px] items-center gap-3 py-1 text-ink no-underline">
                        <span className="w-7 shrink-0 text-ink-soft">{l.number}</span>
                        <span className="min-w-0 flex-1 font-semibold underline">{l.title}</span>
                        {l.free && !s.unlocked && <span className="text-step--1 font-semibold text-positive">Free</span>}
                      </Link>
                    ) : (
                      <span className="flex min-h-[48px] items-center gap-3 py-1 text-ink-soft">
                        <span className="w-7 shrink-0">{l.number}</span>
                        <span className="min-w-0 flex-1">{l.title}</span>
                        <span className="text-step--1">Locked</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            {!s.unlocked && <div className="mt-3"><Unlock subject={s.id} title={s.title} price={catalog.priceCredits} onDone={load} /></div>}
          </details>
        ))}
      </div>
    </section>
  );
}
