"use client";

import CaptchaBox from '@/components/CaptchaBox';
import { useCaptchaReady } from '@/services/captcha';
import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { resetPassword, login as apiLogin } from '@/services/authService';
import { useAuth } from '@/context/AuthContext';
import { roleHome } from '@/utils/roles';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy } from '@/components/v2student/legacy/kit';
import { Button, Callout, Card, useToast } from '@/ui/v2';
import { Input } from '@/ui/v2/Input';
import { signInReason } from '@/services/apiErrors';

function SetPasswordInner() {
  const captchaReady = useCaptchaReady();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { login: setAuth } = useAuth();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState(params.get('email') || '');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [errs, setErrs] = useState<{ email?: string; otp?: string; password?: string }>({});

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errs = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter your email.';
    if (!otp.trim()) next.otp = 'Enter the code from your email.';
    if (password.length < 8) next.password = 'At least 8 characters.';
    setErrs(next);
    if (next.email || next.otp || next.password) return;
    setError(null);
    setLoading(true);
    try {
      // Use the emailed OTP to set the password...
      await resetPassword(email.trim(), otp.trim(), password);
      // ...then sign in straight away for a seamless activation.
      const jwt = await apiLogin(email.trim(), password);
      if (jwt.mfaRequired) {
        // an admin still has the authenticator step, which the sign-in page does
        toast.push({ tone: 'positive', title: 'Password set. Sign in to finish setting up.' });
        router.push('/login');
        return;
      }
      const authUser = await setAuth();
      toast.push({ tone: 'positive', title: 'Account activated, welcome' });
      router.push(roleHome(authUser?.role));
    } catch (err) {
      setError(signInReason(err) ?? 'Could not activate. Check your email and code (it may have expired).');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-4">
      <h1 className="font-serif text-step-3 font-bold text-ink">Activate your account</h1>
      <p className="mb-6 mt-1 text-step-0 text-ink-soft">
        Enter the one-time code from your email and choose a password. This is for first-time sign-in (school admins and teachers) or after a password reset.
      </p>
      <Card className="flex flex-col gap-4 p-5">
        {error ? <Callout tone="pen" title="Could not activate">{error}</Callout> : null}
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Input label="Email address" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
          <Input label="One-time code" autoComplete="one-time-code" value={otp} onChange={(e) => setOtp(e.target.value)} error={errs.otp} />
          <Input label="Choose a password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errs.password} hint="At least 8 characters (10 for school staff). Avoid common words." />
          <CaptchaBox />
          <Button type="submit" size="lg" loading={loading} disabled={!captchaReady} loadingLabel="Activating">Activate and sign in</Button>
        </form>
        <Link href="/forgot-password" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm text-step-0 font-semibold text-accent underline" data-inline-link>Need a new code?</Link>
      </Card>
    </div>
  );
}

export default function SetPasswordPage() {
  return (
    <StudentPage access="any" width="narrow">
      <Suspense fallback={<Busy />}>
        <SetPasswordInner />
      </Suspense>
    </StudentPage>
  );
}
