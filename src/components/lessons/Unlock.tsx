'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { studyService } from '@/services/studyService';
import { Button, ButtonLink } from '@/ui/v2/Button';

/** Buys the whole subject with credits, after saying how many. */
export default function Unlock({ subject, title, price, onDone }: { subject: string; title: string; price: number; onDone: () => void }) {
  const { user } = useAuth();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'credits' | 'other' | null>(null);
  if (!user) return <ButtonLink href="/register">Sign up to unlock all lessons</ButtonLink>;
  const buy = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await studyService.unlock(subject);
      onDone();
    } catch (e) {
      setProblem((e as { response?: { status?: number } }).response?.status === 402 ? 'credits' : 'other');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col items-start gap-2">
      {asking ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-step-0 text-ink">Use {price.toLocaleString('en-US')} credits for all of {title}?</span>
          <Button onClick={buy} disabled={busy}>Yes, unlock</Button>
          <Button variant="secondary" onClick={() => setAsking(false)}>Not now</Button>
        </div>
      ) : (
        <Button onClick={() => setAsking(true)}>Unlock all lessons · {price.toLocaleString('en-US')} credits</Button>
      )}
      <p role="status" className="text-step-0 text-pen">
        {problem === 'credits' && <>You do not have enough credits. <Link href="/wallet" className="font-semibold underline" data-inline-link>Get credits</Link></>}
        {problem === 'other' && 'That did not work. Nothing was taken; please try again.'}
      </p>
    </div>
  );
}
