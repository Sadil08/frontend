'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { ApiError } from '@/services/apiErrors';
import { profileService, type Profile } from '@/services/profileService';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import { Input } from '@/ui/v2/Input';
import BirthFields, { underAge } from './BirthFields';

/** Country and age, and (where the law asks for it) a parent's agreement. Used on first sign-in and from the account menu. */
export default function ProfileForm() {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [country, setCountry] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [guardian, setGuardian] = useState(false);
  const [parent, setParent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const p = await profileService.get(true);
        if (gone) return;
        setProfile(p);
        setCountry(p.country ?? '');
        setMonth(p.birthMonth ? String(p.birthMonth) : '');
        setYear(p.birthYear ? String(p.birthYear) : '');
        if (!p.country) {
          const guess = await profileService.suggestion();
          if (!gone && guess) setCountry((c) => c || guess);
        }
      } catch {
        if (!gone) setLoadFailed(true);
      }
    })();
    return () => {
      gone = true;
    };
  }, []);

  const fail = (e: unknown) => {
    const status = e instanceof ApiError ? e.status : 0;
    // with the date fields locked, the only save the server refuses is a country with a lower consent age
    if (status === 403 && profile?.birthLocked) setError(t('profile.countryLocked'));
    else setError(status === 429 ? t('profile.wait') : (e as Error).message || t('profile.failed'));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!country || !month || !year) {
      setError(t('profile.fill'));
      return;
    }
    if (!profile?.birthLocked && underAge({ country, month, year, guardian }) && !guardian) {
      setError(t('profile.guardianAsk'));
      return;
    }
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      setProfile(await profileService.save({ country, birthYear: Number(year), birthMonth: Number(month), ...(guardian ? { guardianAgreed: true } : {}) }));
      setSaved(true);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setProfile(await profileService.askParent(parent.trim()));
      setParent('');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      setProfile(await profileService.get(true));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  if (loadFailed) return <Callout tone="pen" title={t('profile.loadFailed')} />;
  if (!profile) return <p role="status" className="text-step-0 text-ink-soft">{t('notes.loading')}</p>;

  const status = profile.consentStatus;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="m-0 font-serif text-step-3 font-bold text-ink">{t('profile.title')}</h1>
      <p className="m-0 text-step-0 text-ink-soft">{t('profile.why')}</p>
      <Card>
        <form onSubmit={save} className="flex flex-col gap-4">
          <BirthFields
            value={{ country, month, year, guardian }}
            locked={profile.birthLocked}
            onChange={(p) => {
              if (p.country !== undefined) setCountry(p.country);
              if (p.month !== undefined) setMonth(p.month);
              if (p.year !== undefined) setYear(p.year);
              if (p.guardian !== undefined) setGuardian(p.guardian);
            }}
          />
          <p className="m-0 text-step--1 text-ink-soft">{t('profile.keep')} {t(profile.birthLocked ? 'profile.locked' : 'profile.once')}</p>
          <Button type="submit" size="lg" loading={busy} loadingLabel={t('profile.saving')}>{t('profile.save')}</Button>
        </form>
      </Card>

      {error ? <Callout tone="pen" title={error} /> : null}

      {profile.needsConsent && status !== 'GIVEN' ? (
        <Card>
          <div className="flex flex-col gap-3">
            <h2 className="m-0 font-serif text-step-1 font-semibold text-ink">{t('consent.title')}</h2>
            <p className="m-0 text-step-0 text-ink">{t('consent.body', { age: profile.consentAge })}</p>
            {status === 'PENDING' ? (
              <Callout tone="info" title={t('consent.waiting')}>
                {t('consent.sentTo', { email: profile.parentEmailHint ?? '' })}
              </Callout>
            ) : null}
            {status === 'DECLINED' ? <Callout tone="caution" title={t('consent.declined')}>{t('consent.declinedBody')}</Callout> : null}
            <form onSubmit={ask} className="flex flex-col gap-3">
              <Input label={t('consent.parentEmail')} type="email" autoComplete="off" value={parent} onChange={(e) => setParent(e.target.value)} hint={t('consent.parentHint')} />
              <Button type="submit" loading={busy} loadingLabel={t('profile.saving')} disabled={!parent.trim()}>
                {status === 'PENDING' ? t('consent.resend') : t('consent.send')}
              </Button>
            </form>
            {status === 'PENDING' ? <Button variant="secondary" onClick={refresh} disabled={busy}>{t('consent.check')}</Button> : null}
          </div>
        </Card>
      ) : null}

      {!profile.mustAct && saved ? (
        <Callout tone="positive" title={t('profile.done')}>
          <Link href="/start" className="v2-focus font-semibold text-accent underline underline-offset-2">{t('profile.continue')}</Link>
        </Callout>
      ) : null}
      {profile.needsConsent && status === 'GIVEN' ? <Callout tone="positive" title={t('consent.given')} /> : null}
    </div>
  );
}
