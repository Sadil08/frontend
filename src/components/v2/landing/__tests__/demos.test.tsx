// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import sitemap from '@/app/sitemap';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { FEATURE_SLUGS, LIVE_FEATURE_SLUGS, featurePages } from '@/content/features';
import { DEMOS } from '@/content/marketing';
import { isV2FirstRoute } from '@/ui/v2/routes';
import DemoCard from '../DemoCard';
import DemoShowcase from '../DemoShowcase';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('home page walkthroughs', () => {
  it('shows all three at once and labels only what is not built', () => {
    render(<DemoShowcase />);
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(3);
    expect(cards.map((c) => (within(c).queryByText('Coming soon') ? 'soon' : 'now'))).toEqual(['soon', 'now', 'soon']);
    expect(screen.getAllByRole('link', { name: /How it works/ }).map((a) => a.getAttribute('href')).sort()).toEqual(DEMOS.map((d) => d.href).sort());
  });
  it('steps through by hand', () => {
    render(<DemoCard id="paper" />);
    expect(screen.getByText(DEMOS[0].captions[0])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(screen.getByText(DEMOS[0].captions[1])).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });
  it('plays while on screen and stops when paused', () => {
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private cb: (e: { isIntersecting: boolean }[]) => void) {}
      observe() { this.cb([{ isIntersecting: true }]); }
      disconnect() {}
    });
    render(<DemoCard id="paper" />);
    act(() => vi.advanceTimersByTime(1400));
    expect(screen.getByText(DEMOS[0].captions[1])).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    act(() => vi.advanceTimersByTime(30000));
    expect(screen.getByText(DEMOS[0].captions[1])).toBeTruthy();
  });
});

describe('video preview', () => {
  it('has the video, says it is a concept, and writes out what it shows', () => {
    const { container } = render(<DemoCard id="video" />);
    expect(container.querySelector('video')?.getAttribute('src')).toBe('/videos/ai-explanation-preview.mp4');
    expect(screen.getByText(/concept preview we made/i)).toBeTruthy();
    expect(screen.getByText(DEMOS[2].captions[0])).toBeTruthy();
  });
});

describe('feature pages', () => {
  const pages = featurePages(DEFAULT_BRAND);
  it('has one per walkthrough, linked, in the new look, and in the sitemap only when built', () => {
    expect(pages.map((p) => p.slug)).toEqual([...FEATURE_SLUGS]);
    expect(DEMOS.map((d) => d.href)).toEqual(FEATURE_SLUGS.map((s) => `/features/${s}`));
    for (const d of DEMOS) {
      expect(isV2FirstRoute(d.href)).toBe(true);
      // a feature that is not built yet stays out of the sitemap (and is noindex); a built one is listed
      expect(sitemap().some((e) => e.url.endsWith(d.href)), d.href).toBe(!d.soon);
    }
  });
  it('offers to search engines exactly the features that are built', () => {
    const built = DEMOS.filter((d) => !d.soon).map((d) => d.href.replace('/features/', ''));
    expect([...LIVE_FEATURE_SLUGS].sort()).toEqual(built.sort());
  });
  it('says so in the title and description when a feature is not built', () => {
    for (const p of pages) {
      const soon = DEMOS.find((d) => d.id === p.demo)!.soon;
      expect(/coming soon/i.test(p.title), p.slug).toBe(soon);
      expect(/being built/i.test(p.description), p.slug).toBe(soon);
    }
  });
});
