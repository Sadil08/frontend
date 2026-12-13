import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';
import { cx } from './cx';

export interface AdminItem {
  href: string;
  label: string;
  icon?: IconName;
  current?: boolean;
}
export interface AdminGroup {
  title: string;
  items: AdminItem[];
}

/**
 * Admin chrome inside the app shell: left sidebar (grouped by job) from 900px of its own width, scrolling pill tabs
 * under that. Admin density: pen red is reserved for failure, so the active item uses the accent, not pen.
 */
export function AdminShell({ groups, children }: { groups: AdminGroup[]; children: ReactNode }) {
  const flat = groups.flatMap((g) => g.items);
  return (
    <div className="v2-admin" data-testid="admin-shell">
      <div className="v2-admin-grid">
        <nav className="v2-admin-side" aria-label="Admin sections">
          {groups.map((g) => (
            <div key={g.title} className="mb-4">
              <p className="px-3 pb-1 text-step--1 font-semibold uppercase tracking-wide text-ink-soft">{g.title}</p>
              <ul className="flex flex-col">
                {g.items.map((i) => (
                  <li key={i.href + i.label}>
                    <Link
                      href={i.href}
                      aria-current={i.current ? 'page' : undefined}
                      className={cx('v2-focus v2-state flex min-h-[44px] items-center gap-2 rounded-t-md px-3 text-step-0', i.current ? 'bg-accent-soft font-semibold text-accent-strong' : 'text-ink-soft hover:bg-surface-sunken hover:text-ink')}
                    >
                      {i.icon ? <Icon name={i.icon} size={18} /> : null}
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="min-w-0">
          <nav className="v2-admin-pills v2-scroll-x -mx-1 gap-2 px-1 py-1" aria-label="Admin sections" data-scroll-x>
            {flat.map((i) => (
              <Link
                key={i.href + i.label}
                href={i.href}
                aria-current={i.current ? 'page' : undefined}
                className={cx('v2-focus v2-state inline-flex min-h-[44px] shrink-0 items-center rounded-t-pill border px-4 text-step-0', i.current ? 'border-transparent bg-accent text-accent-on font-semibold' : 'border-line-strong bg-surface-raised text-ink')}
              >
                {i.label}
              </Link>
            ))}
          </nav>
          <div className="mt-2">{children}</div>
        </div>
      </div>
    </div>
  );
}
