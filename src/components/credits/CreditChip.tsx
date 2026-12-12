'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { creditService } from '@/services/creditService';
import { CREDITS_CHANGED } from './events';

/** Small header chip with the PAPER credit balance. Students only; hides itself if the balance cannot load. */
export default function CreditChip() {
  const { user } = useAuth();
  const pathname = usePathname();
  const [credits, setCredits] = useState<number | null>(null);
  const isStudent = user?.role === 'STUDENT' || user?.role === 'SCHOOL_STUDENT';

  useEffect(() => {
    if (!isStudent) {
      setCredits(null);
      return;
    }
    let live = true;
    const load = () =>
      creditService.getCredits().then((c) => live && setCredits(c.paperCredits)).catch(() => live && setCredits(null));
    void load();
    window.addEventListener(CREDITS_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(CREDITS_CHANGED, load);
    };
  }, [isStudent, pathname]);

  if (!isStudent || credits === null) return null;
  return (
    <Link
      href="/start"
      data-testid="credit-chip"
      aria-label={`${credits} paper ${credits === 1 ? 'credit' : 'credits'} left`}
      className={`inline-flex min-h-[2rem] items-center rounded-t-pill border px-t-xs text-step--1 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
        credits > 0 ? 'border-line-strong bg-surface-sunken text-ink' : 'border-caution bg-caution-soft text-ink'
      }`}
    >
      {credits} {credits === 1 ? 'credit' : 'credits'}
    </Link>
  );
}
