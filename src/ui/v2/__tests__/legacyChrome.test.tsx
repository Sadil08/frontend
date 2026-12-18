// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

let path = '/';
vi.mock('next/navigation', () => ({ usePathname: () => path }));

import LegacyChrome from '../LegacyChrome';

const show = (p: string) => {
  path = p;
  return render(
    <LegacyChrome>
      <header data-testid="old-header" />
    </LegacyChrome>,
  );
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const V2_ROUTES = [
  '/', '/login', '/register', '/about', '/privacy', '/terms', '/students', '/parents', '/teachers',
  '/start', '/my-papers', '/my-papers/new', '/my-papers/p1', '/jobs/j1', '/notebook', '/wallet', '/payment/return', '/payment/cancelled',
  '/admin', '/admin/jobs', '/admin/credits', '/admin/users', '/admin/schools', '/admin/feedback', '/dev/ui',
];

describe('old header/footer wrapper with the new UI on by default', () => {
  for (const r of V2_ROUTES) {
    it(`does not render the old chrome on ${r} with no flag set`, () => {
      expect(show(r).queryByTestId('old-header')).toBeNull();
    });
  }
  it('hides the old chrome on the workspace by CSS class (no flash)', () => {
    const { container } = show('/my-papers/p1/workspace');
    expect(container.querySelector('.v2-hide-when-on [data-testid="old-header"]')).not.toBeNull();
  });
  it('keeps the old chrome on a legacy-only route', () => {
    expect(show('/a-page-only-the-old-look-has').queryByTestId('old-header')).not.toBeNull();
  });
  it('with ?ui=off stored, the flag routes get the old chrome back but v2-first pages stay new', () => {
    localStorage.setItem('edify.ui', 'off');
    expect(show('/start').queryByTestId('old-header')).not.toBeNull();
    cleanup();
    // staff and restyled pages have no old version any more, so they keep the new shell
    expect(show('/admin/jobs').queryByTestId('old-header')).toBeNull();
    cleanup();
    expect(show('/bundles').queryByTestId('old-header')).toBeNull();
    cleanup();
    expect(show('/').queryByTestId('old-header')).toBeNull();
  });
});
