import Link from 'next/link';
import ThemeToggle from '@/components/v2/ThemeToggle';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icons';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  current?: boolean;
}

/** Placeholder wordmark: pen-nib glyph + serif name. The name always comes from brand.ts (passed in by the caller). */
export function Wordmark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-serif text-step-1 font-bold text-ink ${className ?? ''}`}>
      <Icon name="pen" size={22} className="text-pen" />
      {name}
    </span>
  );
}

function NavLinks({ items }: { items: NavItem[] }) {
  return (
    <>
      {items.map((n) => (
        <Link key={n.href + n.label} href={n.href} aria-current={n.current ? 'page' : undefined} className="v2-navlink v2-focus v2-state">
          <Icon name={n.icon} />
          {n.label}
        </Link>
      ))}
    </>
  );
}

/**
 * Student shell. The container (not the viewport) decides: under 600px of shell width there is a top bar and a bottom
 * tab bar (padded by the safe-area inset); from 600px a left rail. Same four destinations either way.
 */
export function AppShell({ brandName, items, account, children }: { brandName: string; items: NavItem[]; account?: ReactNode; children: ReactNode }) {
  return (
    <div className="v2-app" data-testid="app-shell">
      <a href="#v2-main" className="v2-skip v2-focus rounded-t-md bg-accent px-4 py-3 text-accent-on">
        Skip to content
      </a>
      <div className="v2-shell">
        <nav className="v2-rail" aria-label="Main">
          <Link href={items[0]?.href ?? '/'} className="v2-focus mb-2 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-t-md" aria-label={`${brandName} home`}>
            <Icon name="pen" size={26} className="text-pen" />
          </Link>
          <NavLinks items={items} />
        </nav>
        <div className="v2-col">
          <header className="v2-topbar">
            <Link href={items[0]?.href ?? '/'} className="v2-logo-top v2-focus items-center rounded-t-md" aria-label={`${brandName} home`}>
              <Wordmark name={brandName} />
            </Link>
            <span className="flex-1" />
            <span className="mr-2 inline-flex">
              <ThemeToggle />
            </span>
            {account}
          </header>
          <main id="v2-main" className="v2-main" tabIndex={-1}>
            {children}
          </main>
          <nav className="v2-tabbar" aria-label="Main tabs">
            <NavLinks items={items} />
          </nav>
        </div>
      </div>
    </div>
  );
}
