"use client";

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Invitations } from '@/components/school/Membership';
import { enrolmentService } from '@/services/enrolmentService';
import { EnrolmentStatus } from '@/types/school';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Button, Callout, Card } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { Input } from '@/ui/v2/Input';

function StudentJoinInner() {
  const { refresh } = useAuth();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<EnrolmentStatus | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return setError('Enter the class code.');
    setError(null);
    setLoading(true);
    try {
      const enr = await enrolmentService.join(code.trim().toUpperCase());
      setStatus(enr.status);
      // Joining a school may have upgraded the role: refresh the server-validated profile.
      await refresh();
    } catch (err) {
      const tooMany = (err as { response?: { status?: number } })?.response?.status === 429;
      setError(tooMany ? 'Too many tries. Wait a while, then try again.' : 'Invalid class code. Please check and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (status === 'PENDING' || status === 'ACTIVE') {
    return (
      <Callout tone={status === 'ACTIVE' ? 'positive' : 'info'} title={status === 'ACTIVE' ? 'You are in' : 'Request sent'}>
        <p>{status === 'ACTIVE' ? 'You have been enrolled in the class.' : 'Your request to join the class is awaiting a teacher’s approval. You will get access once it is accepted.'}</p>
        <ButtonLink href="/student" className="mt-3">Go to my classes</ButtonLink>
      </Callout>
    );
  }

  return (
    <div className="py-4">
      <h1 className="font-serif text-step-3 font-bold text-ink">Join a class</h1>
      <p className="mb-6 mt-1 text-step-0 text-ink-soft">Enter the class code your teacher gave you.</p>
      <Card className="flex flex-col gap-4 p-5">
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Input label="Class code" placeholder="The code from your teacher" autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} error={error ?? undefined} className="uppercase" />
          <Button type="submit" size="lg" loading={loading} loadingLabel="Sending">Request to join</Button>
        </form>
      </Card>
    </div>
  );
}

export default function StudentJoinPage() {
  // A STUDENT asks here and becomes a SCHOOL_STUDENT once a teacher accepts; both may view this page.
  return (
    <StudentPage width="narrow">
      <Invitations />
      <StudentJoinInner />
    </StudentPage>
  );
}
