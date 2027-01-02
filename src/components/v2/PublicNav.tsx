'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

const LINK = 'v2-focus v2-state inline-flex min-h-[44px] items-center rounded-t-md px-3 font-semibold text-ink-soft no-underline hover:bg-surface-sunken hover:text-ink';

const LINKS = [
  ['/lessons', 'Lessons'],
  ['/bundles', 'Past papers'],
  ['/pricing', 'Prices'],
  ['/questions', 'Questions'],
  ['/students', 'Students'],
  ['/parents', 'Parents'],
  ['/teachers', 'Teachers'],
] as const;

/** The public header links: a row on wide screens, a menu button on phones and small tablets. */
export default function PublicNav() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);
  const links = LINKS.map(([href, label]) => (
    <Link key={href} href={href} className={LINK} onClick={() => setOpen(false)}>{label}</Link>
  ));
  return (
    <>
      <nav aria-label="Main" className="hidden lg:flex">{links}</nav>
      <button
        type="button"
        className="v2-focus inline-flex h-11 w-11 items-center justify-center rounded-t-md border border-line text-ink lg:hidden"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls="public-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d={open ? 'M5 5 L17 17 M17 5 L5 17' : 'M3 6 H19 M3 11 H19 M3 16 H19'} />
        </svg>
      </button>
      {open && (
        <nav id="public-menu" aria-label="Menu" className="order-last flex w-full flex-col border-t border-line py-2 lg:hidden">{links}</nav>
      )}
    </>
  );
}
