'use client';

import { FormEvent, useState } from 'react';
import { verifyMfa } from '@/services/authService';
import type { JwtResponse } from '@/types';
import { Button, buttonClass } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Input } from '@/ui/v2/Input';

interface Props {
  challenge: string;
  /** present when there is no authenticator yet */
  setup?: JwtResponse['setup'];
  onSignedIn: (token: string) => Promise<void>;
  onStartAgain: (reason?: string) => void;
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
      }}
    >
      {copied ? 'Copied' : label}
    </Button>
  );
}

/** ADM-1: the second step of an admin's sign-in, setting the authenticator up the first time. */
export default function AdminSecondStep({ challenge, setup, onSignedIn, onStartAgain }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<{ list: string[]; token: string } | null>(null);

  async function confirm(e: FormEvent) {
    e.preventDefault();
    const given = code.replace(/\s/g, '');
    if (!given) {
      setError('Enter the code.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const done = await verifyMfa(challenge, given);
      if (done.recoveryCodes?.length) {
        setCodes({ list: done.recoveryCodes, token: done.token! });
        setBusy(false);
        return;
      }
      await onSignedIn(done.token!);
    } catch (err) {
      const res = (err as { response?: { status?: number; data?: { error?: string } } }).response;
      if (res?.data?.error?.includes('expired')) {
        onStartAgain('That took too long. Enter your email and password again.');
        return;
      }
      setError(
        res?.status === 429
          ? 'Too many wrong codes. Wait 15 minutes, then try again.'
          : res?.status === 400
            ? 'That code is not right. Enter the newest one from your authenticator app.'
            : 'We could not check the code. Check your connection and try again.',
      );
      setBusy(false);
    }
  }

  if (codes) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-serif text-step-3 font-bold text-ink">Save your backup codes</h1>
        <p className="text-step-0 text-ink-soft">
          Each one signs you in once if you lose your phone. Keep them somewhere safe: they are not shown again.
        </p>
        <ul className="grid grid-cols-2 gap-2 rounded-t-md border border-line bg-surface-sunken p-3 font-mono text-step-0 text-ink">
          {codes.list.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <CopyButton text={codes.list.join('\n')} label="Copy all codes" />
        <Button size="lg" loading={busy} loadingLabel="Signing in" onClick={() => { setBusy(true); void onSignedIn(codes.token); }}>
          I have saved these codes
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-serif text-step-3 font-bold text-ink">{setup ? 'Protect your admin account' : 'Enter your code'}</h1>
      {setup ? (
        <>
          <p className="text-step-0 text-ink-soft">
            Admin accounts need a second step. In an authenticator app (Google Authenticator, Microsoft Authenticator or similar), add an
            account with this key.
          </p>
          <p className="break-words rounded-t-md border border-line bg-surface-sunken p-3 text-center font-mono text-step-1 text-ink">
            {setup.secret.match(/.{1,4}/g)!.join(' ')}
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={setup.secret} label="Copy key" />
            <a href={setup.uri} className={buttonClass('secondary', 'md')}>Open in authenticator app</a>
          </div>
        </>
      ) : (
        <p className="text-step-0 text-ink-soft">Open your authenticator app and enter the 6-digit code. A backup code works too.</p>
      )}
      <form onSubmit={confirm} noValidate className="flex flex-col gap-4">
        <Input
          label="Code from the app"
          name="code"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        {error ? <Callout tone="pen" title={error}>{null}</Callout> : null}
        <Button type="submit" size="lg" loading={busy} loadingLabel="Checking">Confirm</Button>
      </form>
      <Button variant="quiet" onClick={() => onStartAgain()}>Start again</Button>
    </div>
  );
}
