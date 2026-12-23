"use client";

import CaptchaBox from '@/components/CaptchaBox';
import { useCaptchaReady } from '@/services/captcha';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { forgotPassword, resetPassword } from '@/services/authService';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Button, Callout, Card, useToast } from '@/ui/v2';
import { Input } from '@/ui/v2/Input';
import { signInReason } from '@/services/apiErrors';

function ForgotPasswordContent() {
  const captchaReady = useCaptchaReady();
    const router = useRouter();
    const toast = useToast();
    const [step, setStep] = useState<1 | 2>(1);
    const [loading, setLoading] = useState(false);
    const [email, setEmail] = useState('');
    const [emailInput, setEmailInput] = useState('');
    const [otp, setOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [fieldErr, setFieldErr] = useState<{ email?: string; otp?: string; pw?: string }>({});
    const [timer, setTimer] = useState(0);

    useEffect(() => {
        if (timer <= 0) return;
        const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
        return () => clearInterval(interval);
    }, [timer]);

    const onEmailFinish = async (e: React.FormEvent) => {
        e.preventDefault();
        const v = emailInput.trim();
        if (!v) return setFieldErr({ email: 'Please enter your email.' });
        if (!/^\S+@\S+\.\S+$/.test(v)) return setFieldErr({ email: 'Please enter a valid email.' });
        setFieldErr({});
        setError(null);
        setLoading(true);
        try {
            await forgotPassword(v);
            setEmail(v);
            setStep(2);
            setTimer(60); // 60 s cooldown before another code
            toast.push({ tone: 'positive', title: 'Code sent to your email' });
        } catch {
            setError('Failed to send the code. Please check your email and try again.');
        } finally {
            setLoading(false);
        }
    };

    const onResetFinish = async (e: React.FormEvent) => {
        e.preventDefault();
        const errs: typeof fieldErr = {};
        if (otp.length !== 6) errs.otp = 'The code must be 6 digits.';
        if (newPassword.length < 8) errs.pw = 'At least 8 characters.';
        setFieldErr(errs);
        if (errs.otp || errs.pw) return;
        setError(null);
        setLoading(true);
        try {
            await resetPassword(email, otp, newPassword);
            toast.push({ tone: 'positive', title: 'Password reset', body: 'Please sign in.' });
            router.push('/login');
        } catch (err) {
            setError(signInReason(err) ?? 'Failed to reset the password. The code is invalid or has expired.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        if (timer > 0) return;
        setLoading(true);
        try {
            await forgotPassword(email);
            setTimer(60);
            toast.push({ tone: 'positive', title: 'Code sent again' });
        } catch {
            setError('Failed to resend the code.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="py-4">
            <Link href="/login" className="v2-focus mb-4 inline-flex min-h-[44px] items-center rounded-t-sm text-step-0 font-semibold text-accent underline" data-inline-link>
                Back to sign in
            </Link>
            <h1 className="font-serif text-step-3 font-bold text-ink">{step === 1 ? 'Forgot your password?' : 'Reset your password'}</h1>
            <p className="mb-6 mt-1 text-step-0 text-ink-soft [overflow-wrap:anywhere]">
                {step === 1 ? 'Enter your email address and we will send you a 6-digit code.' : `Enter the code sent to ${email} and choose a new password.`}
            </p>

            <Card className="flex flex-col gap-4 p-5">
                {error ? <Callout tone="pen" title="That did not work">{error}</Callout> : null}
                {step === 1 ? (
                    <form onSubmit={onEmailFinish} noValidate className="flex flex-col gap-4">
                        <Input label="Email address" type="email" autoComplete="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} error={fieldErr.email} />
                        <CaptchaBox />
                        <Button type="submit" size="lg" loading={loading} disabled={!captchaReady} loadingLabel="Sending">Send code</Button>
                    </form>
                ) : (
                    <form onSubmit={onResetFinish} noValidate className="flex flex-col gap-4">
                        <Input label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} error={fieldErr.otp} className="text-center font-mono tracking-widest" />
                        <Input label="New password" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} error={fieldErr.pw} hint="At least 8 characters (10 for school staff). Avoid common words." />
                        <Button type="submit" size="lg" loading={loading} loadingLabel="Resetting">Reset password</Button>
                        <Button variant="quiet" onClick={handleResendOtp} disabled={timer > 0 || loading || !captchaReady}>
                            {timer > 0 ? `Resend code in ${timer}s` : 'Resend code'}
                        </Button>
                    </form>
                )}
            </Card>
        </div>
    );
}

export default function ForgotPasswordPage() {
    return (
        <StudentPage access="any" width="narrow">
            <ForgotPasswordContent />
        </StudentPage>
    );
}
