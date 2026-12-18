import { ReactNode } from 'react';

const MAP: Record<string, { label: string; tone: string }> = {
  DRAFT: { label: 'Draft', tone: 'bg-surface-sunken text-ink-soft border-line-strong' },
  READING: { label: 'Reading questions', tone: 'bg-accent-soft text-accent-strong border-accent' },
  READY: { label: 'Ready', tone: 'bg-positive-soft text-positive border-positive' },
  FAILED: { label: 'Needs attention', tone: 'bg-negative-soft text-negative border-negative' },
  MARKING: { label: 'Marking', tone: 'bg-accent-soft text-accent-strong border-accent' },
  AWAITING_REVIEW: { label: 'Needs your review', tone: 'bg-caution-soft text-caution border-caution' },
  MARKED: { label: 'Marked', tone: 'bg-positive-soft text-positive border-positive' },
};

const humanise = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

/** Status is always shown as text, never as colour alone. */
export default function StatusChip({ status }: { status: string }): ReactNode {
  const m = MAP[status] ?? { label: humanise(status), tone: 'bg-surface-sunken text-ink-soft border-line-strong' };
  return (
    <span className={`inline-flex items-center rounded-t-pill border px-t-xs py-t-2xs text-step--1 font-medium ${m.tone}`}>
      {m.label}
    </span>
  );
}
