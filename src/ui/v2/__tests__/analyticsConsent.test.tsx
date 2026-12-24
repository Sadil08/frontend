// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AnalyticsConsent, { AnalyticsChoiceLink } from '../AnalyticsConsent';
import { ANALYTICS_CHOICE_KEY, isMeasuredPath, measuredLocation } from '@/config/analytics';

let path = '/';
vi.mock('next/navigation', () => ({ usePathname: () => path }));

const ID = 'G-TEST123';
const scripts = () => Array.from(document.querySelectorAll('script')).filter((s) => s.src.includes('googletagmanager'));

beforeEach(() => {
  window.localStorage.clear();
  document.head.innerHTML = '';
  delete (window as unknown as Record<string, unknown>).__gaLoaded;
  delete (window as unknown as Record<string, unknown>).dataLayer;
});
afterEach(() => {
  cleanup();
  document.head.replaceChildren();
  path = '/';
});

describe('AnalyticsConsent', () => {
  it('does nothing on a host that is not the live site', () => {
    render(<AnalyticsConsent hosts={['edifylabs.app']} id={ID} />);
    expect(screen.queryByTestId('analytics-consent')).toBeNull();
    expect(scripts()).toHaveLength(0);
  });

  it('asks first and loads nothing from Google before a yes', () => {
    render(<AnalyticsConsent hosts={['localhost']} id={ID} />);
    expect(screen.getByTestId('analytics-consent')).toBeTruthy();
    expect(scripts()).toHaveLength(0);
  });

  it('loads Analytics after yes, remembers it, and does not ask again', () => {
    const { unmount } = render(<AnalyticsConsent hosts={['localhost']} id={ID} />);
    fireEvent.click(screen.getByRole('button', { name: /yes, count my visits/i }));
    expect(scripts()).toHaveLength(1);
    expect(scripts()[0].src).toContain(`id=${ID}`);
    expect(window.localStorage.getItem(ANALYTICS_CHOICE_KEY)).toBe('yes');
    expect(screen.queryByTestId('analytics-consent')).toBeNull();
    unmount();
    render(<AnalyticsConsent hosts={['localhost']} id={ID} />);
    expect(screen.queryByTestId('analytics-consent')).toBeNull();
  });

  it('after no, loads nothing and does not ask again, but the footer link asks again', () => {
    render(<><AnalyticsConsent hosts={['localhost']} id={ID} /><AnalyticsChoiceLink /></>);
    fireEvent.click(screen.getByRole('button', { name: /no thanks/i }));
    expect(scripts()).toHaveLength(0);
    expect(window.localStorage.getItem(ANALYTICS_CHOICE_KEY)).toBe('no');
    expect(screen.queryByTestId('analytics-consent')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /visit statistics/i }));
    expect(screen.getByTestId('analytics-consent')).toBeTruthy();
  });

  it('a saved yes loads Analytics straight away without a banner', () => {
    window.localStorage.setItem(ANALYTICS_CHOICE_KEY, 'yes');
    render(<AnalyticsConsent hosts={['localhost']} id={ID} />);
    expect(scripts()).toHaveLength(1);
    expect(screen.queryByTestId('analytics-consent')).toBeNull();
  });
});

describe('what is measured', () => {
  it('measures public pages only', () => {
    for (const p of ['/', '/pricing', '/guides', '/guides/how-to-mark', '/features/past-paper-marking', '/bundles']) expect(isMeasuredPath(p)).toBe(true);
    for (const p of ['/start', '/jobs/abc', '/my-papers/3/workspace', '/notes', '/notebook', '/set-password', '/parent-consent', '/bundles/2', '/login']) expect(isMeasuredPath(p)).toBe(false);
  });

  it('never sends a query string except utm tags', () => {
    expect(measuredLocation('https://edifylabs.app', '/guides', '?token=abc&email=a@b.c&utm_source=ig&utm_medium=reel')).toBe('https://edifylabs.app/guides?utm_source=ig&utm_medium=reel');
    expect(measuredLocation('https://edifylabs.app', '/', '?token=abc')).toBe('https://edifylabs.app/');
  });

  const events = () => ((window as unknown as { dataLayer?: unknown[] }).dataLayer || []).map((a) => Array.from(a as ArrayLike<unknown>)).filter((a) => a[0] === 'event');

  it('switches measuring off on a private page after a yes and reports nothing', () => {
    window.localStorage.setItem(ANALYTICS_CHOICE_KEY, 'yes');
    path = '/jobs/abc';
    render(<AnalyticsConsent hosts={['localhost']} id={ID} />);
    expect((window as unknown as Record<string, unknown>)[`ga-disable-${ID}`]).toBe(true);
    expect(events()).toHaveLength(0);
  });

  it('reports a public page once, with a clean address', () => {
    window.localStorage.setItem(ANALYTICS_CHOICE_KEY, 'yes');
    path = '/pricing';
    render(<AnalyticsConsent hosts={['localhost']} id={ID} />);
    expect((window as unknown as Record<string, unknown>)[`ga-disable-${ID}`]).toBe(false);
    expect(events()).toHaveLength(1);
    expect(events()[0][1]).toBe('page_view');
    expect((events()[0][2] as { page_location: string }).page_location).toBe(`${window.location.origin}/pricing`);
  });
});
