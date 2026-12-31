'use client';

import CaptchaBox from '@/components/CaptchaBox';
import { captcha, useCaptchaReady } from '@/services/captcha';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useRef, useState } from 'react';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import { useAuth } from '@/context/AuthContext';
import { signInReason } from '@/services/apiErrors';
import { isEmailNotVerified, login, register, resendVerification, verifyEmail } from '@/services/authService';
import type { JwtResponse } from '@/types';
import AdminSecondStep from './AdminSecondStep';
import { Button } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Input } from '@/ui/v2/Input';
import { afterSignIn } from '@/components/community/returnTo';
import RedirectIfSignedIn from '../landing/RedirectIfSignedIn';
import BirthFields, { underAge, type Birth } from '@/components/profile/BirthFields';

/** Words for a failed sign-in. Fixed texts, never raw backend bodies. */
export function authErrorMessage(err: unknown): string {
  const status = (err as { response?: { status?: number } })?.response?.status;
  const hasResponse = !!(err as { response?: unknown })?.response;
  const reason = signInReason(err);
  if (reason) return reason;
  if (status === 401 || status === 403) return 'That email and password do not match. Please check them and try again.';
  if (status === 404) return 'We could not find an account with that email. You can create one instead.';
  if (status === 409) return 'An account with that email already exists. Try signing in instead.';
  if (status === 429) return 'Too many tries. Please wait a moment and try again.';
  if (!hasResponse) return 'We could not reach the server. Check your connection and try again.';
  return 'That did not work. Please try again.';
}

interface Fields {
  name: string;
  email: string;
  password: string;
}
type FieldErrors = Partial<Record<keyof Fields | 'age', string>>;

export function validate(v: Fields, isRegister: boolean, born?: Birth): FieldErrors {
  const e: FieldErrors = {};
  if (isRegister && born) {
    if (!born.country || !born.month || !born.year) e.age = 'Choose your country and the month and year you were born.';
    else if (underAge(born) && !born.guardian) e.age = 'Ask your parent or guardian, then tick the box.';
  }
  if (isRegister && !v.name.trim()) e.name = 'Please enter your name.';
  if (!v.email.trim()) e.email = 'Please enter your email address.';
  else if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = 'That does not look like an email address.';
  if (!v.password) e.password = 'Please enter your password.';
  else if (isRegister && v.password.length < 8) e.password = 'At least 8 characters.';
  return e;
}

/** Sign in / create account card. Google first (when the server has it on), then email and password. */
export default function AuthFormV2({ isRegister }: { isRegister: boolean }) {
  const captchaReady = useCaptchaReady();
  const { login: setAuth } = useAuth();
  const router = useRouter();
  const [v, setV] = useState<Fields>({ name: '', email: '', password: '' });
  const [born, setBorn] = useState<Birth>({ country: '', month: '', year: '', guardian: false });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [second, setSecond] = useState<JwtResponse | null>(null);

  const set = (k: keyof Fields) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  const [confirming, setConfirming] = useState(false);
  const [code, setCode] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const confirmed = useRef(false);

  async function finish() {
    const user = await setAuth();
    router.push(afterSignIn(user?.role));
  }

  /** Back to the password, which is typed again. */
  function startAgain(reason?: string) {
    setSecond(null);
    setV((p) => ({ ...p, password: '' }));
    setFormError(reason ?? null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const fe = validate(v, isRegister, born);
    setErrors(fe);
    setFormError(null);
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      if (isRegister) {
        await register(v.email.trim(), v.password, v.name.trim(), undefined, {
          country: born.country,
          birthYear: Number(born.year),
          birthMonth: Number(born.month),
          guardianAgreed: born.guardian,
        });
        // The account exists but cannot sign in until the mailed code is typed.
        setNote('We sent a code to your email.');
        setConfirming(true);
        setBusy(false);
        return;
      }
      await signIn();
    } catch (err) {
      if (isEmailNotVerified(err)) {
        setNote('Please confirm your email first. Type the code we sent, or ask for a new one.');
        setConfirming(true);
        setBusy(false);
        return;
      }
      setFormError(authErrorMessage(err));
      setBusy(false);
    }
  }

  async function signIn() {
    const jwt = await login(v.email.trim(), v.password);
    if (jwt.mfaRequired) {
      setSecond(jwt);
      setBusy(false);
      return;
    }
    await finish();
  }

  /** Check the mailed code, then sign in with the password still in the form (after the widget makes a new token). */
  async function confirm(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!confirmed.current && !code.trim()) {
      setFormError('Type the code from your email.');
      return;
    }
    setBusy(true);
    try {
      if (!confirmed.current) {
        await verifyEmail(v.email.trim(), code);
        confirmed.current = true;
      }
      if (!(await captcha.fresh())) {
        setFormError('Your email is confirmed. Complete the check below, then press the button again to sign in.');
        setBusy(false);
        return;
      }
      await signIn();
    } catch (err) {
      const reason = (err as { response?: { data?: { error?: unknown } } })?.response?.data?.error;
      setFormError(
        typeof reason === 'string' && /code/i.test(reason) ? reason : authErrorMessage(err),
      );
      setBusy(false);
    }
  }

  async function sendAgain() {
    setFormError(null);
    setBusy(true);
    try {
      await resendVerification(v.email.trim());
      setNote('If that address needs confirming, a new code is on its way. It can take a minute.');
    } catch (err) {
      setFormError(authErrorMessage(err));
    }
    setBusy(false);
  }

  if (second) {
    return (
      <div className="w-full max-w-[420px] rounded-t-lg border border-line bg-surface-raised p-5 shadow-t-1">
        <AdminSecondStep challenge={second.challenge!} setup={second.setup} onSignedIn={finish} onStartAgain={startAgain} />
      </div>
    );
  }

  if (confirming) {
    return (
      <div className="w-full max-w-[420px] rounded-t-lg border border-line bg-surface-raised p-5 shadow-t-1">
        <h1 className="font-serif text-step-3 font-bold text-ink">Confirm your email</h1>
        <p className="mt-1 text-step-0 text-ink-soft">
          {note} It was sent to <strong>{v.email.trim()}</strong>. Check your spam folder too.
        </p>
        <form onSubmit={confirm} noValidate className="mt-4 flex flex-col gap-4">
          <Input
            label="Confirmation code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(e: { target: { value: string } }) => setCode(e.target.value)}
          />
          {formError ? (
            <div id="auth-error">
              <Callout tone="pen" title="That did not work">{formError}</Callout>
            </div>
          ) : null}
          <CaptchaBox />
          <Button type="submit" size="lg" loading={busy} disabled={!captchaReady} loadingLabel="Checking" className="w-full">
            Confirm and sign in
          </Button>
        </form>
        <p className="mt-3 flex flex-wrap gap-x-4">
          <button type="button" onClick={sendAgain} disabled={busy || !captchaReady} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2 disabled:opacity-50">
            Send a new code
          </button>
          <button type="button" onClick={() => { setConfirming(false); setCode(''); setFormError(null); confirmed.current = false; }} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">
            Use a different email
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[420px] rounded-t-lg border border-line bg-surface-raised p-5 shadow-t-1">
      <RedirectIfSignedIn />
      <h1 className="font-serif text-step-3 font-bold text-ink">{isRegister ? 'Create your account' : 'Sign in'}</h1>
      <p className="mt-1 text-step-0 text-ink-soft">
        {isRegister ? 'Sign in with Google and your first paper is free. No card needed.' : 'Welcome back. Pick up where you left off.'}
      </p>

      <div className="mt-4">
        <GoogleSignInButton variant="v2" redirectFor={afterSignIn} onError={setFormError} />
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-4" aria-describedby={formError ? 'auth-error' : undefined}>
        {isRegister ? <Input label="Your name" name="name" autoComplete="name" value={v.name} onChange={set('name')} error={errors.name} /> : null}
        <Input label="Email address" name="email" type="email" inputMode="email" autoComplete="email" value={v.email} onChange={set('email')} error={errors.email} />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete={isRegister ? 'new-password' : 'current-password'}
          value={v.password}
          onChange={set('password')}
          error={errors.password}
          hint={isRegister ? 'At least 8 characters. Avoid common words.' : undefined}
        />
        {isRegister ? (
          <>
            <BirthFields value={born} onChange={(p) => setBorn((b) => ({ ...b, ...p }))} />
            {errors.age ? <p role="alert" className="m-0 text-step--1 font-semibold text-negative">{errors.age}</p> : null}
          </>
        ) : null}
        {formError ? (
          <div id="auth-error">
            <Callout tone="pen" title={isRegister ? 'We could not create your account' : 'We could not sign you in'}>{formError}</Callout>
          </div>
        ) : null}
        <CaptchaBox />
        <Button type="submit" size="lg" loading={busy} disabled={!captchaReady} loadingLabel={isRegister ? 'Creating your account' : 'Signing in'} className="w-full">
          {isRegister ? 'Create account' : 'Sign in'}
        </Button>
      </form>

      {isRegister ? null : (
        <p className="mt-3 flex flex-wrap gap-x-4">
          <Link href="/forgot-password" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">Forgot password?</Link>
          <Link href="/set-password" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">First time? Activate with a code</Link>
        </p>
      )}
      <p className="mt-2 text-step--1 text-ink-soft">
        Your papers stay private, there are no ads, and photos are deleted after 90 days.{' '}
        <Link data-inline-link href="/privacy" className="v2-focus rounded-t-sm text-accent underline">Privacy promise</Link>
      </p>
      <p className="mt-2 text-step-0 text-ink">
        {isRegister ? 'Already have an account? ' : 'New here? '}
        <Link href={isRegister ? '/login' : '/register'} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md font-semibold text-accent underline underline-offset-2">
          {isRegister ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
