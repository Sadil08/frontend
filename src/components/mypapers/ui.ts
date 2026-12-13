/** Shared class strings for the upload-and-mark screens. Tokens only: no hex, no raw palette colours. */
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const btn = `inline-flex min-h-[2.75rem] items-center justify-center gap-t-xs rounded-t-md px-t-lg py-t-xs text-step-0 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
export const ui = {
  page: 'mx-auto w-full max-w-3xl px-t-md py-t-lg sm:px-t-lg sm:py-t-xl',
  h1: 'text-step-3 font-semibold text-ink',
  h2: 'text-step-1 font-semibold text-ink',
  muted: 'text-step--1 text-ink-soft',
  card: 'rounded-t-lg border border-line bg-surface-raised p-t-md shadow-t-sm sm:p-t-lg',
  btnPrimary: `${btn} bg-accent text-accent-on hover:bg-accent-strong`,
  btnSecondary: `${btn} border border-line-strong bg-surface-raised text-ink hover:bg-surface-sunken`,
  btnDanger: `${btn} bg-negative text-accent-on hover:opacity-90`,
  btnLink: `text-accent underline underline-offset-2 hover:text-accent-strong rounded-t-sm ${focus}`,
  input: `block w-full min-h-[2.75rem] rounded-t-md border border-line-strong bg-surface-raised px-t-sm py-t-xs text-step-0 text-ink placeholder:text-ink-faint ${focus}`,
  label: 'mb-t-2xs block text-step--1 font-medium text-ink',
  alertError: 'rounded-t-md border border-negative bg-negative-soft p-t-sm text-step--1 text-negative',
  alertInfo: 'rounded-t-md border border-accent bg-accent-soft p-t-sm text-step--1 text-ink',
  alertWarn: 'rounded-t-md border border-caution bg-caution-soft p-t-sm text-step--1 text-ink',
};
