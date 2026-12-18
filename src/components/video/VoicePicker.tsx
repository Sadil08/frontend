'use client';

import { useId } from 'react';
import { useI18n } from '@/i18n';
import { VOICES } from '@/services/explanationService';

/** Which narrator speaks the next video. A choice, not a price: every voice costs the same. */
export default function VoicePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const id = useId();
  return (
    <label htmlFor={id} className="inline-flex min-h-[44px] items-center gap-2 text-step-0 text-ink">
      {t('video.voiceLabel')}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="v2-focus min-h-[44px] rounded-t-md border border-line-strong bg-surface-raised px-2 text-ink">
        {VOICES.map((v, i) => <option key={v.id} value={v.id}>{t('video.voiceN', { n: i + 1, name: v.label })}</option>)}
      </select>
    </label>
  );
}
