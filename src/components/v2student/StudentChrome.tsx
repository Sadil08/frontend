'use client';

import Link from 'next/link';
import { AccountMenu } from '@/ui/v2/AccountMenu';
import { menuLinks } from './legacy/nav';

/** The account menu and footer shared by every signed-in student frame, so no screen offers fewer links than another. */

const MENU_LINK = 'v2-focus v2-state flex min-h-[44px] items-center rounded-t-md px-3 text-step-0 font-semibold text-ink no-underline hover:bg-surface-sunken';

export function StudentAccountMenu({ email, role, onSignOut }: { email?: string; role?: string; onSignOut: () => void }) {
  return (
    <AccountMenu name="Account">
      <p className="break-words px-3 text-step--1 text-ink-soft">{email}</p>
      {menuLinks(role).map((l) => (
        <Link key={l.href} href={l.href} className={MENU_LINK}>{l.label}</Link>
      ))}
      <button type="button" className={`${MENU_LINK} w-full text-left`} onClick={onSignOut}>
        Sign out
      </button>
    </AccountMenu>
  );
}

/** Footer inside the signed-in shell: the places that are not in the main navigation. */
export function StudentFooter({ role }: { role: string | undefined }) {
  const links = [...menuLinks(role), { href: '/about', label: 'About' }, { href: '/privacy', label: 'Privacy' }, { href: '/terms', label: 'Terms' }];
  return (
    <footer className="mt-12 border-t border-line pt-4" data-testid="student-footer">
      <nav aria-label="More" className="flex flex-wrap">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="v2-focus v2-state inline-flex min-h-[44px] items-center rounded-t-md px-3 text-step--1 font-semibold text-ink-soft no-underline hover:bg-surface-sunken hover:text-ink">
            {l.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
