'use client';

import { useMemo } from 'react';
import { useI18n } from '@/i18n';
import { COUNTRIES } from '@/services/profileService';

const SELECT = 'v2-focus v2-state disabled:cursor-not-allowed disabled:opacity-60 min-h-[44px] w-full min-w-0 rounded-t-sm border border-line-strong bg-surface-sunken px-3 text-[16px] text-ink';
export const ADULT_AGE = 18;

/** The youngest the student could be: born on the last day of that month. The same rule as the server's. */
export function youngestAge(year: number, month: number, today = new Date()): number {
  const born = new Date(year, month, 0);
  const before = today.getMonth() < born.getMonth() || (today.getMonth() === born.getMonth() && today.getDate() < born.getDate());
  return today.getFullYear() - born.getFullYear() - (before ? 1 : 0);
}

export interface Birth {
  country: string;
  month: string;
  year: string;
  guardian: boolean;
}

/** True once both are chosen and the student may be under 18. */
export const underAge = (b: Birth) => !!b.month && !!b.year && youngestAge(Number(b.year), Number(b.month)) < ADULT_AGE;

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-step-0 font-semibold text-ink">{label}</label>
      {children}
    </div>
  );
}

/** Country, birth month and year, and for under-18s the parent tick. Used at sign-up and on the profile screen. */
export default function BirthFields({ value, onChange, locked = false }: { value: Birth; onChange: (patch: Partial<Birth>) => void; locked?: boolean }) {
  const { t, locale } = useI18n();
  const names = useMemo(() => {
    let regions: Intl.DisplayNames | null = null;
    try {
      regions = new Intl.DisplayNames([locale], { type: 'region' });
    } catch {
      regions = null;
    }
    return (code: string) => (code === 'XX' ? t('profile.other') : regions?.of(code) ?? code);
  }, [locale, t]);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(locale, { month: 'long' })), [locale]);
  const thisYear = new Date().getFullYear();
  const years = useMemo(() => Array.from({ length: 80 }, (_, i) => thisYear - i), [thisYear]);

  return (
    <>
      <Field id="profile-country" label={t('profile.country')}>
        <select id="profile-country" className={SELECT} value={value.country} onChange={(e) => onChange({ country: e.target.value })}>
          <option value="">{t('profile.choose')}</option>
          {COUNTRIES.map((c) => <option key={c} value={c}>{names(c)}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-2 items-end gap-3">
        <Field id="profile-month" label={t('profile.month')}>
          <select id="profile-month" className={SELECT} disabled={locked} value={value.month} onChange={(e) => onChange({ month: e.target.value })}>
            <option value="">{t('profile.choose')}</option>
            {months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </Field>
        <Field id="profile-year" label={t('profile.year')}>
          <select id="profile-year" className={SELECT} disabled={locked} value={value.year} onChange={(e) => onChange({ year: e.target.value })}>
            <option value="">{t('profile.choose')}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
      </div>
      {!locked && underAge(value) ? (
        <label className="flex min-h-[44px] items-start gap-3 text-step-0 text-ink">
          <input type="checkbox" className="mt-1 h-5 w-5 flex-none" checked={value.guardian} onChange={(e) => onChange({ guardian: e.target.checked })} />
          <span className="min-w-0">{t('profile.guardian')}</span>
        </label>
      ) : null}
    </>
  );
}
