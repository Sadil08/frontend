'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import ProfileGate from '@/components/profile/ProfileGate';
import { ui } from '@/components/mypapers/ui';
import { communityService, reasonOf, type CommunityMe } from '@/services/communityService';
import { rememberReturn } from './returnTo';
import type { useCommunityMe } from './useCommunityMe';

/** Shows the writing box only to someone who may use it; otherwise says what is missing. */
export default function JoinGate({ who, action, children }: { who: ReturnType<typeof useCommunityMe>; action: string; children: ReactNode }) {
  const path = usePathname();
  const { user, loading, me } = who;
  if (loading || (user && !me)) return <p role="status" className={ui.muted}>Loading&hellip;</p>;

  if (!user) {
    const remember = () => rememberReturn(path ?? '/questions');
    return (
      <div className={ui.card}>
        <p className="text-step-0 text-ink">Sign up free to {action}. Reading is open to everyone.</p>
        <div className="mt-t-sm flex flex-wrap gap-t-sm">
          <Link href="/register" onClick={remember} className={`${ui.btnPrimary} no-underline`}>Sign up</Link>
          <Link href="/login" onClick={remember} className={`${ui.btnSecondary} no-underline`}>Sign in</Link>
        </div>
      </div>
    );
  }
  if (me!.blocked === 'SCHOOL_ACCOUNT') return <p className={ui.alertInfo}>School accounts can read questions but cannot post yet.</p>;
  if (me!.blocked) {
    return (
      <div className={ui.alertInfo}>
        <ProfileGate />
        <p>{me!.blocked === 'CONSENT_NEEDED' ? 'You can post as soon as your parent or guardian says yes by email.' : 'Tell us your birth month and year first, then you can post.'}</p>
      </div>
    );
  }
  if (!me!.nickname) return <NicknameForm onSaved={who.setMe} />;
  return <>{children}</>;
}

function NicknameForm({ onSaved }: { onSaved: (me: CommunityMe) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className={ui.card}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          onSaved(await communityService.setNickname(name.trim()));
        } catch (err) {
          setError(reasonOf(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="nickname" className={ui.label}>Pick a nickname</label>
      <p className={`${ui.muted} mb-t-xs`}>Everyone sees it on your posts. Do not use your real name.</p>
      <div className="flex flex-wrap gap-t-sm">
        <input id="nickname" className={`${ui.input} max-w-xs`} value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" />
        <button type="submit" className={ui.btnPrimary} disabled={busy || name.trim().length < 3}>Save</button>
      </div>
      {error && <p role="alert" className={`${ui.alertError} mt-t-sm`}>{error}</p>}
    </form>
  );
}
