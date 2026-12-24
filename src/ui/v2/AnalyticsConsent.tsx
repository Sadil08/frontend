'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ANALYTICS_CHOICE_KEY, ANALYTICS_HOSTS, ANALYTICS_REOPEN_EVENT, GA_MEASUREMENT_ID, isMeasuredPath, measuredLocation } from '@/config/analytics';
import { Button } from './Button';

type Choice = 'yes' | 'no';
type GaWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; __gaLoaded?: boolean };

function readChoice(): Choice | null {
  try {
    const v = window.localStorage.getItem(ANALYTICS_CHOICE_KEY);
    return v === 'yes' || v === 'no' ? v : null;
  } catch {
    return null;
  }
}

/** Loads Google Analytics, only after a visitor said yes. The script is added from our own (nonce-trusted) code. */
export function loadAnalytics(id: string): void {
  const w = window as GaWindow;
  (w as unknown as Record<string, unknown>)[`ga-disable-${id}`] = false;
  if (w.__gaLoaded) return;
  w.__gaLoaded = true;
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    // gtag.js reads `arguments` objects from the data layer, so an arrow function would not work here
    // eslint-disable-next-line prefer-rest-params
    w.dataLayer!.push(arguments);
  };
  w.gtag('js', new Date());
  // no automatic page view: pages are reported one by one below, public pages only, without a query string
  w.gtag('config', id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

/**
 * Asks once whether Analytics may measure visits, and remembers the answer in this browser. Nothing from Google loads
 * before a yes. Saying no later switches measuring off again.
 */
export default function AnalyticsConsent({ hosts = ANALYTICS_HOSTS, id = GA_MEASUREMENT_ID }: { hosts?: string[]; id?: string }) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(false);
  const pathname = usePathname() || '/';

  useEffect(() => {
    if (!hosts.includes(window.location.hostname)) return;
    const choice = readChoice();
    if (choice === 'yes') { loadAnalytics(id); setOn(true); }
    else if (choice === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(ANALYTICS_REOPEN_EVENT, reopen);
    return () => window.removeEventListener(ANALYTICS_REOPEN_EVENT, reopen);
  }, [hosts, id]);

  const choose = (choice: Choice) => {
    try {
      window.localStorage.setItem(ANALYTICS_CHOICE_KEY, choice);
    } catch {
      /* private mode: the choice just lasts until the page closes */
    }
    if (choice === 'yes') { loadAnalytics(id); setOn(true); }
    else {
      (window as unknown as Record<string, unknown>)[`ga-disable-${id}`] = true;
      setOn(false);
    }
    setOpen(false);
  };

  // measure a page only if the visitor said yes and it is a public page; everywhere else Analytics is switched off
  useEffect(() => {
    const w = window as unknown as GaWindow & Record<string, unknown>;
    if (!on) return;
    const measured = isMeasuredPath(pathname);
    w[`ga-disable-${id}`] = !measured;
    if (measured && w.gtag) {
      w.gtag('event', 'page_view', {
        page_location: measuredLocation(window.location.origin, pathname, window.location.search),
        page_title: document.title,
      });
    }
  }, [on, pathname, id]);

  if (!open) return null;
  return (
    <div
      role="region"
      aria-label="Visit statistics"
      data-testid="analytics-consent"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-[560px] rounded-t-md border border-line-strong bg-surface-raised p-4 shadow-lg"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <p className="text-step-0 text-ink">May we count visits with Google Analytics?</p>
      <p className="mt-1 text-step--1 text-ink-soft">
        It tells us which pages people read, so we can improve them. It uses cookies and sends Google the page you visited and an approximate location, never your papers or answers. There is no advertising.{' '}
        <a data-inline-link className="v2-focus rounded-t-sm text-accent underline" href="/privacy">Privacy promise</a>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => choose('yes')}>Yes, count my visits</Button>
        <Button variant="secondary" onClick={() => choose('no')}>No thanks</Button>
      </div>
    </div>
  );
}

/** A footer button that opens the question again, so a choice can be changed. */
export function AnalyticsChoiceLink({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(ANALYTICS_REOPEN_EVENT))}>
      Visit statistics
    </button>
  );
}
