'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n';
import { creditService } from '@/services/creditService';
import { CREDITS_CHANGED } from './events';

/** Small header chip with the paper credit balance, and the AI balance when there is any. Students only; hides itself if the balance cannot load. */
export default function CreditChip() {
  const { user } = useAuth();
  const pathname = usePathname();
  const { t } = useI18n();
  const [credits, setCredits] = useState<{ paper: number; ai: number } | null>(null);
  const isStudent = user?.role === 'STUDENT' || user?.role === 'SCHOOL_STUDENT';

  useEffect(() => {
    if (!isStudent) {
      setCredits(null);
      return;
    }
    let live = true;
    const load = () =>
      creditService.getCredits().then((c) => live && setCredits({ paper: c.paperCredits, ai: Math.floor(c.aiCredits ?? 0) })).catch(() => live && setCredits(null));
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
      href="/wallet"
      data-testid="credit-chip"
      className={`inline-flex min-h-[2.75rem] items-center rounded-t-pill border px-t-xs text-step--1 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus ${
        credits.paper > 0 || credits.ai > 0 ? 'border-line-strong bg-surface-sunken text-ink' : 'border-caution bg-caution-soft text-ink'
      }`}
    >
      {t(credits.paper === 1 ? 'header.credit' : 'header.credits', { n: credits.paper })}
      {credits.ai > 0 ? ` · ${t('header.aiCredits', { n: credits.ai })}` : ''}
    </Link>
  );
}
