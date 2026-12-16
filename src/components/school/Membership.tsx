'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { enrolmentService } from '@/services/enrolmentService';
import type { SchoolInvitation } from '@/types/school';
import { Button, Callout, Card } from '@/ui/v2';

/** A school cannot add a student by itself: its invitations wait here until the student answers. */
export function Invitations({ onChange }: { onChange?: () => void }) {
  const { refresh } = useAuth();
  const [list, setList] = useState<SchoolInvitation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setList(await enrolmentService.invitations());
    } catch {
      setList([]); // the page works without them; apiClient has already said what went wrong
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const answer = async (i: SchoolInvitation, accept: boolean) => {
    setBusy(true);
    setError('');
    try {
      await (accept ? enrolmentService.accept(i.id) : enrolmentService.decline(i.id));
      if (accept) await refresh(); // joining a school changes the role
      await load();
      onChange?.();
    } catch {
      setError('We could not do that. If you already belong to another school, leave it first.');
    } finally {
      setBusy(false);
    }
  };

  if (!list.length) return null;
  return (
    <section aria-label="School invitations" className="mb-4 flex flex-col gap-3">
      {error ? <Callout tone="pen" title={error} /> : null}
      {list.map((i) => (
        <Card key={i.id} className="flex flex-col gap-3">
          <p className="m-0 text-step-0 text-ink [overflow-wrap:anywhere]">
            <strong>{i.schoolName}</strong> has invited you to the class <strong>{i.className}</strong>. If you accept, the school can see the work you do for it.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button loading={busy} loadingLabel="Saving" aria-label={`Accept ${i.className} at ${i.schoolName}`} onClick={() => void answer(i, true)}>
              Accept
            </Button>
            <Button variant="secondary" disabled={busy} aria-label={`Decline ${i.className} at ${i.schoolName}`} onClick={() => void answer(i, false)}>
              Decline
            </Button>
          </div>
        </Card>
      ))}
    </section>
  );
}

export function LeaveSchool({ onChange }: { onChange?: () => void }) {
  const { user, refresh } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (user?.role !== 'SCHOOL_STUDENT') return null;
  const leave = async () => {
    setBusy(true);
    try {
      await enrolmentService.leaveSchool();
      await refresh();
      onChange?.();
    } catch {
      /* toast handled by apiClient */
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };
  return (
    <div className="mt-6 flex flex-col gap-2">
      {confirming ? (
        <Card className="flex flex-col gap-3">
          <p className="m-0 text-step-0 text-ink">Leave your school? You lose access to its classes and papers, including your results there. The school keeps the work you did for it.</p>
          <div className="flex flex-wrap gap-2">
            <Button loading={busy} loadingLabel="Leaving" onClick={() => void leave()}>
              Yes, leave
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
              Stay
            </Button>
          </div>
        </Card>
      ) : (
        <Button variant="quiet" className="self-start" onClick={() => setConfirming(true)}>
          Leave school
        </Button>
      )}
    </div>
  );
}
