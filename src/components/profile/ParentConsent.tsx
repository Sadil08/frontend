'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useBrand } from '@/config/brand';
import { useI18n } from '@/i18n';
import { ApiError } from '@/services/apiErrors';
import { profileService } from '@/services/profileService';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';

type State = 'loading' | 'ready' | 'invalid' | 'expired' | 'yes' | 'no' | 'failed';

/** The page a parent opens from the email. No account: the link's one-time token is the credential. */
export default function ParentConsent() {
  const { t } = useI18n();
  const brand = useBrand();
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<State>('loading');
  const [age, setAge] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const info = await profileService.consentInfo(token);
        if (!gone) {
          setAge(info.consentAge);
          setState('ready');
        }
      } catch (e) {
        if (!gone) setState(e instanceof ApiError && e.status === 410 ? 'expired' : 'invalid');
      }
    })();
    return () => {
      gone = true;
    };
  }, [token]);

  const answer = async (agree: boolean) => {
    setBusy(true);
    try {
      await profileService.answer(token, agree);
      setState(agree ? 'yes' : 'no');
    } catch {
      setState('failed');
    } finally {
      setBusy(false);
    }
  };

  if (state === 'loading') return <p role="status" className="text-step-0 text-ink-soft">{t('notes.loading')}</p>;
  if (state === 'invalid') return <Callout tone="pen" title={t('parent.invalid')}>{t('parent.invalidBody')}</Callout>;
  if (state === 'expired') return <Callout tone="caution" title={t('parent.expired')}>{t('parent.expiredBody')}</Callout>;
  if (state === 'failed') return <Callout tone="pen" title={t('profile.failed')} />;
  if (state === 'yes') return <Callout tone="positive" title={t('parent.yesDone')}>{t('parent.yesBody')}</Callout>;
  if (state === 'no') return <Callout tone="info" title={t('parent.noDone')}>{t('parent.noBody')}</Callout>;

  return (
    <Card>
      <div className="flex flex-col gap-3">
        <h1 className="m-0 font-serif text-step-2 font-bold text-ink">{t('parent.title', { brand: brand.name })}</h1>
        <p className="m-0 text-step-0 text-ink">{t('parent.body', { brand: brand.name, age })}</p>
        <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-step-0 text-ink">
          <li>{t('parent.item1')}</li>
          <li>{t('parent.item2')}</li>
          <li>{t('parent.item3')}</li>
        </ul>
        <p className="m-0 text-step--1 text-ink-soft">{t('parent.contact', { email: brand.supportEmail })}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => void answer(true)} loading={busy} loadingLabel={t('profile.saving')}>{t('parent.agree')}</Button>
          <Button variant="secondary" onClick={() => void answer(false)} disabled={busy}>{t('parent.decline')}</Button>
        </div>
      </div>
    </Card>
  );
}
