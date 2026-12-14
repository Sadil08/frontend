'use client';

import { languageSwitchOn, LOCALES, setLocale, useI18n, type Locale } from '.';

export default function LanguagePicker() {
  const { locale, t } = useI18n();
  if (!languageSwitchOn()) return null;
  return (
    <label className="flex flex-col gap-1 px-3 py-1 text-step--1 font-semibold text-ink-soft">
      {t('menu.language')}
      <select className="v2-focus min-h-[44px] rounded-t-md border border-line-strong bg-surface-raised px-2 text-step-0 text-ink" value={locale} onChange={(e) => setLocale(e.target.value as Locale)}>
        {Object.entries(LOCALES).map(([code, name]) => (
          <option key={code} value={code}>{name}</option>
        ))}
      </select>
    </label>
  );
}
