import Link from 'next/link';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND, companyLine, FORMER_NAME } from '@/config/brandDefaults';
import { boardDisclaimer } from '@/content/marketing';
import { Wordmark } from '@/ui/v2/AppShell';
import { ThemeSwitch } from '@/ui/v2/AccountMenu';
import V2First from './V2First';
import ThemeToggle from './ThemeToggle';
import HeaderAuthLink from './HeaderAuthLink';
import { AnalyticsChoiceLink } from '@/ui/v2/AnalyticsConsent';
import { socialProfiles } from '@/config/socials';

const LINK = 'v2-focus v2-state inline-flex min-h-[44px] items-center rounded-t-md px-3 font-semibold text-ink-soft no-underline hover:bg-surface-sunken hover:text-ink';
const PAD = 'mx-auto w-full max-w-[1200px] px-[14px] md:px-6 lg:px-8';

/**
 * Chrome for the public pages (landing, about, legal, audience pages, auth). Server component; the theme toggle and the
 * sign-in link are small client islands. The brand name always comes from brand.ts.
 */
export default function PublicShell({ children, compact }: { children: ReactNode; compact?: boolean }) {
  const brand = DEFAULT_BRAND;
  return (
    <V2First>
      <a href="#v2-main" className="v2-skip v2-focus rounded-t-md bg-accent px-4 py-3 text-accent-on">
        Skip to content
      </a>
      <header className="border-b border-line bg-surface" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className={`${PAD} flex flex-wrap items-center gap-x-2 gap-y-0 py-1.5`}>
          <Link href="/" className="v2-focus inline-flex min-h-[44px] items-center rounded-t-md no-underline" aria-label={`${brand.name} home`}>
            <Wordmark name={brand.name} />
          </Link>
          <span className="flex-1" />
          {compact ? (
            <nav aria-label="Main" className="flex">
              <Link href="/pricing" className={LINK}>Prices</Link>
            </nav>
          ) : (
            <nav aria-label="Main" className="order-last flex w-full flex-wrap lg:order-none lg:w-auto">
              <Link href="/questions" className={LINK}>Questions</Link>
              <Link href="/bundles" className={LINK}>Bundles</Link>
              <Link href="/pricing" className={LINK}>Prices</Link>
              <Link href="/students" className={LINK}>Students</Link>
              <Link href="/parents" className={LINK}>Parents</Link>
              <Link href="/teachers" className={LINK}>Teachers</Link>
            </nav>
          )}
          <ThemeToggle />
          <HeaderAuthLink />
        </div>
      </header>
      <main id="v2-main" tabIndex={-1}>
        {children}
      </main>
      <footer className="mt-12 border-t border-line bg-surface-raised">
        <div className={`${PAD} grid gap-6 pb-24 pt-8 md:grid-cols-[1fr_auto] md:pb-8`}>
          <div className="flex flex-col gap-3">
            <Wordmark name={brand.name} />
            <p className="max-w-prose text-step--1 text-ink-soft">{boardDisclaimer(brand)}</p>
            <p className="max-w-prose text-step--1 text-ink-soft">{brand.name} was previously called {FORMER_NAME}.</p>
            <p className="max-w-prose text-step--1 text-ink-soft">
              Questions? <a data-inline-link className="v2-focus rounded-t-sm text-accent underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a>
            </p>
            <p className="max-w-prose text-step--1 text-ink-soft">{brand.name} is a product of {companyLine}.</p>
          </div>
          <div className="flex flex-col gap-3 md:items-end">
            <nav aria-label="Footer" className="flex flex-wrap md:justify-end">
              <Link href="/features/past-paper-marking" className={LINK}>Paper marking</Link>
              <Link href="/features/notes" className={LINK}>Notes</Link>
              <Link href="/features/ai-video-explanations" className={LINK}>AI video (coming soon)</Link>
              <Link href="/questions" className={LINK}>Questions and answers</Link>
              <Link href="/guides" className={LINK}>Guides</Link>
              <Link href="/bundles" className={LINK}>Paper bundles</Link>
              <Link href="/pricing" className={LINK}>Prices</Link>
              <Link href="/about" className={LINK}>About</Link>
              <Link href="/privacy" className={LINK}>Privacy</Link>
              <AnalyticsChoiceLink className={LINK} />
              <Link href="/terms" className={LINK}>Terms</Link>
              <Link href="/refunds" className={LINK}>Refunds</Link>
              <Link href="/contact" className={LINK}>Contact</Link>
            </nav>
            {socialProfiles(brand.domain).length > 0 && (
              <nav aria-label="Social channels" className="flex flex-wrap md:justify-end">
                {socialProfiles(brand.domain).map((x) => (
                  <a key={x.url} href={x.url} rel="me noopener noreferrer" target="_blank" className={LINK}>{x.label}</a>
                ))}
              </nav>
            )}
            <ThemeSwitch />
          </div>
        </div>
      </footer>
    </V2First>
  );
}
