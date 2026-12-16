'use client';

/** Small building blocks shared by the admin screens: loading hook, status chip, fields, data table, pager, confirm. */
import './admin.css';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Button, Callout, Card, Chip, Icon, Input, useToast } from '@/ui/v2';
import { cx } from '@/ui/v2/cx';
import { DEFAULT_BRAND } from '@/config/brand';
import { ApiError } from '@/services/apiErrors';
import { jobStatus, type StatusView } from './format';
import type { JobState } from '@/services/adminOpsService';

/* ---- loading ------------------------------------------------------------------------------------------------- */

export interface Loaded<T> {
  data?: T;
  error?: ApiError;
  loading: boolean;
  reload: () => void;
}

/** Runs `fn` on mount and whenever `key` changes. Keeps the previous data while reloading; ignores late answers. */
export function useLoad<T>(fn: () => Promise<T>, key: string): Loaded<T> {
  const [state, setState] = useState<{ data?: T; error?: ApiError; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let live = true;
    setState((s) => ({ data: s.data, loading: true }));
    fnRef.current().then(
      (data) => live && setState({ data, loading: false }),
      (e: unknown) => live && setState((s) => ({ data: s.data, loading: false, error: e instanceof ApiError ? e : new ApiError('Something went wrong. Please try again.') })),
    );
    return () => {
      live = false;
    };
  }, [key, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** One write at a time: busy flag, the server's message on failure, a toast on success. Resolves true when it worked. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const toast = useToast();
  const run = useCallback(
    async (fn: () => Promise<unknown>, done: string | (() => string)): Promise<boolean> => {
      setBusy(true);
      setError(undefined);
      try {
        await fn();
        toast.push({ tone: 'positive', title: typeof done === 'function' ? done() : done }); // a function: the wording depends on the answer
        return true;
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [toast],
  );
  const reset = useCallback(() => setError(undefined), []);
  return { busy, error, run, reset };
}

/** A failed write, said where the button is. */
export function ActionError({ children }: { children?: string }) {
  return children ? (
    <p role="alert" className="text-pen">
      {children}
    </p>
  ) : null;
}

/* ---- status -------------------------------------------------------------------------------------------------- */

/** Word + shape + tone. `data-status` lets the G5 gate find every status element. */
export function StatusChip({ view }: { view: StatusView }) {
  return (
    <Chip tone={view.tone} icon={view.icon} className="whitespace-nowrap">
      <span data-status={view.label}>{view.label}</span>
    </Chip>
  );
}
export const JobChip = ({ state, errorCode }: { state: JobState; errorCode?: string | null }) => <StatusChip view={jobStatus(state, errorCode)} />;

/* ---- layout bits --------------------------------------------------------------------------------------------- */

export function PageHeader({ eyebrow, title, children, area = 'Admin' }: { eyebrow?: string; title: string; children?: ReactNode; area?: string }) {
  // the tab title follows the screen (and gives the document a non-empty title even before Next streams its metadata)
  useEffect(() => {
    document.title = `${title} · ${DEFAULT_BRAND.name}${area ? ` ${area}` : ''}`;
  }, [title, area]);
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">{eyebrow}</p> : null}
        <h1 className="font-serif text-step-3 font-semibold">{title}</h1>
      </div>
      {children ? <div className="adm-actions">{children}</div> : null}
    </div>
  );
}

export function Panel({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  const hid = useId();
  return (
    <Card role="region" aria-labelledby={hid} id={id} className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={hid} className="font-serif text-step-1 font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </Card>
  );
}

export function ErrorBox({ error, onRetry, what }: { error: ApiError; onRetry?: () => void; what: string }) {
  return (
    <Callout tone="pen" title={`Could not load ${what}`}>
      <p>{error.message}</p>
      {onRetry ? (
        <Button variant="secondary" className="mt-2" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </Callout>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="py-6 text-ink-soft">
      Loading {what}…
    </p>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-t-lg border border-dashed border-line-strong p-6 text-center">
      <p className="font-serif text-step-1 font-semibold">{title}</p>
      {children ? <p className="mt-1 text-ink-soft">{children}</p> : null}
    </div>
  );
}

/* ---- fields -------------------------------------------------------------------------------------------------- */

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: string;
  options: { value: string; label: string }[];
}
export function SelectField({ label, options, className, id, ...rest }: SelectProps) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={fid} className="text-step-0 font-semibold">
        {label}
      </label>
      <select id={fid} className={cx('adm-select v2-focus', className)} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextAreaField({ label, hint, className, id, ...rest }: { label: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={fid} className="text-step-0 font-semibold">
        {label}
      </label>
      <textarea id={fid} aria-describedby={hint ? `${fid}-h` : undefined} className={cx('adm-select v2-focus', className)} {...rest} />
      {hint ? (
        <p id={`${fid}-h`} className="text-step--1 text-ink-soft">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
export { Input };

/* ---- data table ---------------------------------------------------------------------------------------------- */

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** first cell of the card on a phone: full width, no label */
  primary?: boolean;
  /** full width on a phone */
  wide?: boolean;
  numeric?: boolean;
}

/**
 * One DOM for both layouts: a real table above 600px of container width, stacked cards below (admin.css). Explicit ARIA
 * roles keep the table semantics when the cards switch the elements to display:block.
 */
export function DataTable<T>({ caption, columns, rows, rowKey }: { caption: string; columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string | number }) {
  return (
    <table className="adm-table" role="table" aria-label={caption}>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((c) => (
            <th key={c.key} role="columnheader" scope="col" className={c.numeric ? 'adm-num' : undefined}>
              {c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((r) => (
          <tr key={rowKey(r)} role="row">
            {columns.map((c) => (
              <td key={c.key} role="cell" data-label={c.header} data-primary={c.primary ? 'true' : undefined} data-wide={c.wide ? 'true' : undefined} className={c.numeric ? 'adm-num' : undefined}>
                {c.cell(r)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 0-based page in, 0-based page out; shows "Page 2 of 5" and the total as words. */
export function Pager({ page, totalPages, totalElements, onPage, noun }: { page: number; totalPages: number; totalElements: number; onPage: (p: number) => void; noun: string }) {
  const last = Math.max(0, totalPages - 1);
  return (
    <nav className="mt-3 flex flex-wrap items-center justify-between gap-3" aria-label={`${noun} pages`}>
      <p className="text-step--1 text-ink-soft" aria-live="polite">
        {totalElements} {totalElements === 1 ? noun.replace(/ies$/, 'y').replace(/s$/, '') : noun}, page {Math.min(page, last) + 1} of {Math.max(1, totalPages)}
      </p>
      <div className="adm-actions">
        <Button variant="secondary" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" disabled={page >= last} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

/* ---- confirm ------------------------------------------------------------------------------------------------- */

/**
 * Destructive actions never fire from one click: this panel names the consequence first. The optional reason (max 200)
 * goes to the audit entry. It is rendered inside the drawer or a sheet, so it never stacks one dialog on another.
 */
export function ConfirmPanel({
  title,
  consequence,
  confirmLabel,
  danger,
  busy,
  error,
  reasonMax,
  onConfirm,
  onBack,
  backLabel = 'Go back',
}: {
  title: string;
  consequence: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
  /** when set, shows the optional reason field */
  reasonMax?: number;
  onConfirm: (reason: string) => void;
  onBack: () => void;
  backLabel?: string;
}) {
  const [reason, setReason] = useState('');
  const first = useRef<HTMLElement>(null);
  useEffect(() => {
    first.current?.focus();
  }, []);
  return (
    <div className="flex flex-col gap-3" data-testid="confirm-panel">
      <h3 ref={first as React.RefObject<HTMLHeadingElement>} tabIndex={-1} className="font-serif text-step-1 font-semibold">
        {title}
      </h3>
      <div className="text-ink-soft">{consequence}</div>
      {reasonMax ? (
        <Input label="Reason (optional)" maxLength={reasonMax} value={reason} onChange={(e) => setReason(e.target.value)} hint={`Saved in the audit log. ${reason.length} of ${reasonMax} characters.`} autoComplete="off" />
      ) : null}
      {error ? (
        <Callout tone="pen" title="That did not work">
          {error}
        </Callout>
      ) : null}
      <div className="adm-actions">
        <Button variant={danger ? 'danger' : 'primary'} loading={busy} loadingLabel="Working" onClick={() => onConfirm(reason)}>
          {confirmLabel}
        </Button>
        <Button variant="quiet" disabled={busy} onClick={onBack}>
          {backLabel}
        </Button>
      </div>
    </div>
  );
}

export { Icon };
