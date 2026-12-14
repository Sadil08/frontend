'use client';

import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, type InputHTMLAttributes } from 'react';
import { Button, Card, Chip, Icon } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import type { ChipTone } from '@/ui/v2/Chip';
import { cx } from '@/ui/v2/cx';

/** Page title block: serif h1, optional lead text and actions. Every restyled screen has exactly one h1. */
export function PageHead({ title, lead, actions, id }: { title: string; lead?: ReactNode; actions?: ReactNode; id?: string }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-64">
        <h1 id={id} className="font-serif text-step-3 font-bold text-ink [overflow-wrap:anywhere]">{title}</h1>
        {lead ? <p className="mt-1 max-w-prose text-step-0 text-ink-soft">{lead}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Quiet empty state with one next step (serif heading, never a decorative emoji). */
export function Empty({ title, children, href, action }: { title: string; children?: ReactNode; href?: string; action?: string }) {
  return (
    <Card className="flex flex-col items-start gap-2 p-6" data-testid="empty">
      <h2 className="font-serif text-step-2 font-bold text-ink">{title}</h2>
      {children ? <p className="max-w-prose text-step-0 text-ink-soft">{children}</p> : null}
      {href && action ? <ButtonLink href={href} className="mt-2">{action}</ButtonLink> : null}
    </Card>
  );
}

/** Loading text for a region: a word, never a spinner alone. */
export function Busy({ label = 'Loading' }: { label?: string }) {
  return (
    <p role="status" className="py-6 text-step-0 text-ink-soft" data-testid="busy">
      {label}&hellip;
    </p>
  );
}

/** A section with a heading that is announced as a landmark region. */
export function Section({ title, children, aside, className }: { title: string; children: ReactNode; aside?: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cx('mb-8', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={id} className="font-serif text-step-2 font-bold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const CONTROL = 'v2-focus v2-state min-h-[44px] w-full min-w-0 rounded-t-sm border border-line-strong bg-surface-sunken px-3 text-[16px] text-ink placeholder:text-ink-faint disabled:cursor-not-allowed disabled:opacity-50';

function FieldShell({ label, hint, error, fid, children }: { label: string; hint?: ReactNode; error?: string; fid: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={fid} className="text-step-0 font-semibold text-ink">{label}</label>
      {children}
      {hint ? <p id={`${fid}-hint`} className="text-step--1 text-ink-soft">{hint}</p> : null}
      {error ? (
        <p id={`${fid}-err`} className="text-step--1 font-semibold text-pen">
          <span className="v2-sr-only">Error: </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}
const describe = (id: string, hint?: ReactNode, error?: string) => [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;

export interface SelectOption {
  value: string | number;
  label: string;
}

/** Native select with a visible label (works with the keyboard and screen readers everywhere; 44px tall). */
export const SelectField = forwardRef<HTMLSelectElement, { label: string; options: SelectOption[]; placeholder?: string; hint?: ReactNode; error?: string } & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'>>(function SelectField(
  { label, options, placeholder, hint, error, id, className, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} fid={fid}>
      <select ref={ref} id={fid} aria-invalid={error ? true : undefined} aria-describedby={describe(fid, hint, error)} className={cx(CONTROL, className)} {...rest}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </FieldShell>
  );
});

export const TextAreaField = forwardRef<HTMLTextAreaElement, { label: string; hint?: ReactNode; error?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextAreaField(
  { label, hint, error, id, className, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} fid={fid}>
      <textarea ref={ref} id={fid} aria-invalid={error ? true : undefined} aria-describedby={describe(fid, hint, error)} className={cx(CONTROL, 'min-h-[7rem] py-2', className)} {...rest} />
    </FieldShell>
  );
});

/** Checkbox with the whole row as the 44px target. */
export const CheckField = forwardRef<HTMLInputElement, { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(function CheckField({ label, className, ...rest }, ref) {
  return (
    <label className={cx('flex min-h-[44px] cursor-pointer items-center gap-3 text-step-0 text-ink', className)}>
      <input ref={ref} type="checkbox" className="v2-focus h-6 w-6 shrink-0 accent-[rgb(var(--c-accent))]" {...rest} />
      <span>{label}</span>
    </label>
  );
});

/** Previous / next with the current page in words. Pages are 0-based in the services, shown 1-based. */
export function Pager({ page, pageSize, total, onPage, label = 'Pages' }: { page: number; pageSize: number; total: number; onPage: (page: number) => void; label?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-6 flex flex-wrap items-center justify-center gap-3">
      <Button variant="secondary" disabled={page <= 0} onClick={() => onPage(page - 1)}>Previous<span className="v2-sr-only"> page</span></Button>
      <p className="text-step-0 text-ink-soft" aria-live="polite">Page {page + 1} of {pages}</p>
      <Button variant="secondary" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>Next<span className="v2-sr-only"> page</span></Button>
    </nav>
  );
}

/** A number on paper: serif numeral with a label. */
export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'positive' | 'pen' | 'caution' }) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <p className="text-step--1 font-semibold text-ink-soft">{label}</p>
      <p className={cx('font-serif text-step-3 font-bold tabular-nums', tone === 'positive' && 'text-positive', tone === 'pen' && 'text-pen', tone === 'caution' && 'text-caution', !tone && 'text-ink')}>{value}</p>
    </Card>
  );
}

const TYPE_TONE: Record<string, ChipTone> = { MCQ: 'accent', ESSAY: 'neutral', MIXED: 'review' };
const TYPE_WORD: Record<string, string> = { MCQ: 'Multiple choice', ESSAY: 'Essay', MIXED: 'Mixed' };
export const bundleTypeLabel = (t: string | undefined) => (t ? TYPE_WORD[t] ?? t : '');
export function TypeChip({ type }: { type: string }) {
  return <Chip tone={TYPE_TONE[type] ?? 'neutral'} icon={false}>{bundleTypeLabel(type)}</Chip>;
}

export const money = (n: number | undefined | null) => `$${(typeof n === 'number' ? n : 0).toFixed(2)}`;

/** Chip showing a removable filter. The remove target is a full 44px button with its own label. */
export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-t-pill border border-line-strong bg-surface-sunken pl-3 text-step--1 font-semibold text-ink">
      {label}
      <button type="button" onClick={onRemove} aria-label={`Remove filter ${label}`} className="v2-focus v2-state grid h-11 w-11 place-items-center rounded-t-pill hover:bg-line">
        <Icon name="close" size={14} strokeWidth={3} />
      </button>
    </span>
  );
}
