'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { noteService, type StorageMeter as Meter } from '@/services/noteService';
import { Callout } from '@/ui/v2/Callout';

const MB = 1024 * 1024;
const mb = (bytes: number) => (bytes / MB >= 10 ? Math.round(bytes / MB) : Math.round((bytes / MB) * 10) / 10);

/** How much picture storage the student uses, shown before any charge. Hidden if it cannot be loaded. */
export default function StorageMeter() {
  const { t, locale } = useI18n();
  const [m, setM] = useState<Meter | null>(null);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const v = await noteService.storage();
        if (!gone) setM(v);
      } catch {
        /* the meter is a courtesy: notes work without it */
      }
    })();
    return () => {
      gone = true;
    };
  }, []);

  if (!m) return null;
  const pct = Math.min(100, Math.round((m.usedBytes / Math.max(1, m.freeBytes)) * 100));
  return (
    <section aria-label={t('storage.title')} className="flex flex-col gap-2 rounded-t-lg border border-line bg-surface-raised p-3">
      <p className="m-0 text-step-0 text-ink">{t('storage.used', { used: mb(m.usedBytes), free: mb(m.freeBytes) })}</p>
      <div role="progressbar" aria-label={t('storage.title')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken">
        <div className={`h-full ${m.over ? 'bg-caution' : 'bg-accent'}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="m-0 text-step--1 text-ink-soft">{t('storage.free')}</p>
      {m.over ? (
        <Callout tone="caution" title={m.lowBalance ? t('storage.lowTitle') : t('storage.overTitle')}>
          {t('storage.charge', {
            credits: m.monthlyCredits,
            date: new Date(m.nextChargeOn + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long' }),
            balance: m.balance,
          })}{' '}
          {m.lowBalance ? t('storage.lowBody') : null}
        </Callout>
      ) : null}
    </section>
  );
}
