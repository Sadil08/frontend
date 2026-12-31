'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Pictures, when } from '@/components/community/bits';
import MathText from '@/components/workspace/MathText';
import { ui } from '@/components/mypapers/ui';
import { communityService, reasonOf, type Flagged } from '@/services/communityService';

export default function AdminCommunityPage() {
  const [items, setItems] = useState<Flagged[] | null>(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState('');
  const load = useCallback(() => {
    communityService.flagged().then(setItems, (e) => setError(reasonOf(e)));
  }, []);
  useEffect(load, [load]);
  const act = async (action: () => Promise<unknown>) => {
    setError('');
    try {
      await action();
      setConfirming('');
      load();
    } catch (e) {
      setError(reasonOf(e));
    }
  };
  return (
    <div className="space-y-t-md">
      <h1 className={ui.h1}>Reported questions and answers</h1>
      <p className={ui.muted}>Three reports hide a post. To delete any other post, open it on the <Link className={ui.btnLink} href="/questions">Questions page</Link>.</p>
      {error && <p role="alert" className={ui.alertError}>{error}</p>}
      {!items && !error && <p role="status" className={ui.muted}>Loading&hellip;</p>}
      {items?.length === 0 && <p className={ui.card}>Nothing is waiting for you.</p>}
      {items?.map((f) => {
        const key = `${f.type}-${f.id}`;
        return (
          <article key={key} className={ui.card}>
            <p className={ui.muted}>{f.type} by {f.author} (user {f.authorId}) · {when(f.createdAt)} · {f.reports} {f.reports === 1 ? 'report' : 'reports'}{f.hidden && ' · hidden'}</p>
            <div className="mt-t-xs overflow-x-auto break-words text-step-0 text-ink"><MathText text={f.text} /></div>
            {f.reasons && <p className={`${ui.alertWarn} mt-t-xs break-words`}>{f.reasons}</p>}
            <Pictures images={f.images} what="Reported" />
            <div className="mt-t-sm flex flex-wrap gap-t-sm">
              <Link href={`/questions/${f.questionId}`} className={`${ui.btnSecondary} no-underline`}>Open</Link>
              <button type="button" className={ui.btnSecondary} onClick={() => void act(() => communityService.keep(f.type, f.id))}>It is fine, keep it</button>
              {confirming === key
                ? <button type="button" className={ui.btnDanger} onClick={() => void act(() => communityService.adminRemove(f.type, f.id))}>Yes, delete it</button>
                : <button type="button" className={ui.btnDanger} onClick={() => setConfirming(key)}>Delete</button>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
