'use client';

/** AI credits: what AI may cost per day and month, the margin on charges, and giving or taking back a student's AI credits. */
import { useState, type FormEvent } from 'react';
import { Button, Callout, Input, useToast } from '@/ui/v2';
import { adminAiCreditsService, newRequestId } from '@/services/adminAiCreditsService';
import { ApiError } from '@/services/apiErrors';
import { formatDateTime, formatMicros } from './format';
import { PricesPanel } from './prices';
import { ConfirmPanel, ErrorBox, Loading, PageHeader, Panel, useLoad } from './kit';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Whole numbers or up to two decimals, 0.01 up to the server's limit: 2,000 for a gift, 10,000 taken back. */
export function parseCredits(text: string, max = 10000): { value?: number; error?: string } {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { error: 'Enter a number of credits, with at most two decimals' };
  const v = Number(t);
  if (v < 0.01 || v > max) return { error: `Credits must be between 0.01 and ${max.toLocaleString('en-US')}` };
  return { value: v };
}

export function parseMargin(text: string): { value?: number; error?: string } {
  const t = text.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(t) || Number(t) > 500) return { error: 'Enter a margin from 0 to 500 percent' };
  return { value: Number(t) };
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  return (
    <div>
      <p className="m-0">
        <strong className="tabular-nums">{formatMicros(used)}</strong> <span className="text-ink-soft">{label} of {limit > 0 ? formatMicros(limit) : 'no allowance (AI is stopped)'}</span>
      </p>
      <div className="adm-meter" role="meter" aria-label={`${label} spend against its limit`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} data-level={pct >= 100 ? 'bad' : pct >= 80 ? 'warn' : 'ok'}>
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Adjust({ mode, onDone }: { mode: 'grant' | 'refund'; onDone: () => void }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [credits, setCredits] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ email?: string; credits?: string; reason?: string }>({});
  const [review, setReview] = useState<{ email: string; credits: number; reason: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string>();
  const give = mode === 'grant';

  const check = (e: FormEvent) => {
    e.preventDefault();
    const c = parseCredits(credits, give ? 2000 : 10000);
    const next = {
      email: EMAIL.test(email.trim()) ? undefined : 'Enter the student’s email address',
      credits: c.error,
      reason: !reason.trim() ? 'A reason is required: it goes in the audit log' : undefined,
    };
    setErrors(next);
    if (next.email || next.credits || next.reason) return;
    setFailed(undefined);
    setReview({ email: email.trim(), credits: c.value as number, reason: reason.trim(), id: newRequestId() });
  };

  const confirm = async () => {
    if (!review) return;
    setBusy(true);
    setFailed(undefined);
    try {
      const a = { email: review.email, credits: review.credits, reason: review.reason };
      const r = give ? await adminAiCreditsService.grant(a, review.id) : await adminAiCreditsService.refund(a, review.id);
      toast.push({ tone: 'positive', title: give ? 'Credits added' : 'Credits taken back', body: `${review.email} now has ${r.balance} credits.` });
      setReview(null);
      setEmail('');
      setCredits('');
      setReason('');
      onDone();
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (review) {
    return (
      <ConfirmPanel
        title={give ? 'Add these credits?' : 'Take these credits back?'}
        consequence={
          <p>
            {give ? 'Add' : 'Take back'} <strong>{review.credits}</strong> credits {give ? 'to' : 'from'} <strong>{review.email}</strong>.{review.reason ? ` Reason: ${review.reason}.` : ''} This is written to the audit log.
          </p>
        }
        confirmLabel={give ? 'Add credits' : 'Take credits back'}
        danger={!give}
        busy={busy}
        error={failed}
        onConfirm={confirm}
        onBack={() => setReview(null)}
        backLabel="Change it"
      />
    );
  }
  return (
    <form onSubmit={check} className="flex flex-col gap-3" aria-label={give ? 'Give credits' : 'Take credits back'} noValidate>
      <Input label="Student email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="off" />
      <Input label="Credits" inputMode="decimal" value={credits} onChange={(e) => setCredits(e.target.value)} error={errors.credits} hint="1 credit is worth $0.01" autoComplete="off" />
      <Input label="Reason (required)" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} autoComplete="off" />
      <div>
        <Button type="submit" variant={give ? 'primary' : 'secondary'}>
          {give ? 'Review and add' : 'Review and take back'}
        </Button>
      </div>
    </form>
  );
}

/** Stops or allows every AI call, for everyone. Asked twice, because students notice. */
function PowerSwitch({ on, onDone }: { on: boolean; onDone: () => void }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string>();

  const flip = async () => {
    setBusy(true);
    setFailed(undefined);
    try {
      await adminAiCreditsService.setEnabled(!on);
      toast.push({ tone: 'positive', title: on ? 'AI is off' : 'AI is on', body: on ? 'No AI call can start until you switch it on.' : 'Marking, reading and chat can use AI again.' });
      setAsking(false);
      onDone();
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="AI switch">
      <p className="mb-3">
        <strong>{on ? 'AI is on.' : 'AI is off.'}</strong> {on ? 'Students can use it, within the limits below.' : 'Nothing is sent to AI and nothing is spent. Students are told AI is switched off and are not charged.'}
      </p>
      {asking ? (
        <ConfirmPanel
          title={on ? 'Switch AI off for everyone?' : 'Switch AI on?'}
          consequence={<p>{on ? 'Reading papers, marking, note chat and videos stop for every student and school. This is written to the audit log.' : 'Anyone who can sign in may start using AI, and it costs you money up to the limits below. This is written to the audit log.'}</p>}
          confirmLabel={on ? 'Switch off' : 'Switch on'}
          danger
          busy={busy}
          error={failed}
          onConfirm={flip}
          onBack={() => setAsking(false)}
          backLabel="Cancel"
        />
      ) : (
        <Button variant={on ? 'secondary' : 'primary'} onClick={() => setAsking(true)}>
          {on ? 'Switch AI off' : 'Switch AI on'}
        </Button>
      )}
    </Panel>
  );
}

export function AiCreditsScreen() {
  const toast = useToast();
  const data = useLoad(() => adminAiCreditsService.settings(), 'ai-settings');
  const s = data.data;
  const [margin, setMargin] = useState('');
  const [marginError, setMarginError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const saveMargin = async (e: FormEvent) => {
    e.preventDefault();
    const m = parseMargin(margin);
    setMarginError(m.error);
    if (m.error) return;
    setSaving(true);
    try {
      await adminAiCreditsService.setMargin(m.value as number);
      toast.push({ tone: 'positive', title: 'Margin saved', body: `New AI charges now add ${m.value}%. Earlier charges are unchanged.` });
      setMargin('');
      data.reload();
    } catch (err) {
      setMarginError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Money" title="Credits and prices">
        <Button variant="secondary" onClick={data.reload}>
          Refresh
        </Button>
      </PageHeader>
      {data.error && !s ? <ErrorBox error={data.error} what="the AI credit settings" onRetry={data.reload} /> : null}
      {data.loading && !s ? <Loading what="the AI credit settings" /> : null}
      {s ? (
        <>
          <PowerSwitch on={s.aiEnabled} onDone={data.reload} />
          <Panel title="What AI may cost" aside={<span className="text-step--1 text-ink-soft">Hard limits, set on the server</span>}>
            <div className="flex flex-col gap-3">
              <Meter label="today" used={s.spend.todayMicros} limit={s.spend.dailyLimitMicros} />
              <Meter label="this month" used={s.spend.monthMicros} limit={s.spend.monthlyLimitMicros} />
              <p className="m-0 text-step--1 text-ink-soft">When a limit is reached, every AI call stops until the next day or month. The limits are changed in the server settings, not here.</p>
            </div>
          </Panel>
          <Panel title="Lowest margin">
            <p className="mb-3">
              Students pay the listed price. If the AI&apos;s cost plus <strong>{s.marginPercent}%</strong>{s.feePercent ? ` and a ${s.feePercent}% payment fee` : ''} comes to more, they pay that, up to the maximum they were shown. One credit is worth {formatMicros(s.creditValueMicros)}.
            </p>
            <form onSubmit={saveMargin} className="adm-filters mb-3" aria-label="Change the margin" noValidate>
              <Input label="New margin (percent)" inputMode="decimal" value={margin} onChange={(e) => setMargin(e.target.value)} error={marginError} hint="0 to 500. Applies to new charges only." autoComplete="off" />
              <div>
                <Button type="submit" loading={saving} loadingLabel="Saving">
                  Save margin
                </Button>
              </div>
            </form>
            {s.history.length ? (
              <ul className="adm-list" aria-label="Margin history">
                {s.history.map((h, i) => (
                  <li key={`${h.changedAt}-${i}`}>
                    <span className="tabular-nums">{h.marginPercent}%</span>
                    <span className="text-ink-soft">{formatDateTime(h.changedAt)}, by user {h.changedBy}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-soft">The margin has not been changed yet.</p>
            )}
          </Panel>
        </>
      ) : null}
      <PricesPanel />
      <div className="adm-two">
        <Panel title="Give credits">
          <Adjust mode="grant" onDone={data.reload} />
        </Panel>
        <Panel title="Take credits back">
          <Callout tone="caution" title="For refunds and corrections">
            This cannot take a balance below zero. Every change is in the credit ledger and the audit log.
          </Callout>
          <div className="mt-3">
            <Adjust mode="refund" onDone={data.reload} />
          </div>
        </Panel>
      </div>
    </>
  );
}
