"use client";

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { acceptInvite } from '@/services/authService';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, useToast } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { Input } from '@/ui/v2/Input';
import { signInReason } from '@/services/apiErrors';

function AcceptInviteInner() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const token = params.get('token') || '';
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errs, setErrs] = useState<{ name?: string; password?: string }>({});

  if (!token) {
    return (
      <div className="py-4">
        <Callout tone="caution" title="Invalid invite link">
          <p>This link is missing its token.</p>
          <ButtonLink href="/login" className="mt-3">Go to sign in</ButtonLink>
        </Callout>
      </div>
    );
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errs = {};
    if (!name.trim()) next.name = 'Please enter your name.';
    if (password.length < 10) next.password = 'At least 10 characters.';
    setErrs(next);
    if (next.name || next.password) return;
    setError(null);
    setLoading(true);
    try {
      await acceptInvite(token, name.trim(), password);
      toast.push({ tone: 'positive', title: 'Account ready', body: 'Please sign in.' });
      router.push('/login');
    } catch (err) {
      setError(signInReason(err) ?? 'This invite is invalid or has expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-4">
      <h1 className="font-serif text-step-3 font-bold text-ink">Accept your invitation</h1>
      <p className="mb-6 mt-1 text-step-0 text-ink-soft">Set your name and password to join your school as a teacher.</p>
      <Card className="flex flex-col gap-4 p-5">
        {error ? <Callout tone="pen" title="Invite problem">{error}</Callout> : null}
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Input label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} />
          <Input label="Choose a password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errs.password} hint="At least 10 characters. Avoid common words." />
          <Button type="submit" size="lg" loading={loading} loadingLabel="Activating">Activate account</Button>
        </form>
      </Card>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <StudentPage access="any" width="narrow">
      <Suspense fallback={<Busy />}>
        <AcceptInviteInner />
      </Suspense>
    </StudentPage>
  );
}
