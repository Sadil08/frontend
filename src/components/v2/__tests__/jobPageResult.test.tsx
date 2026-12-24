// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/jobs/j1', useParams: () => ({ id: 'j1' }) }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'STUDENT', email: 's@x.test' }, loading: false, logout: vi.fn() }) }));
vi.mock('@/services/creditService', () => ({ creditService: { getCredits: vi.fn().mockResolvedValue({ paperCredits: 3 }) } }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { getWorkspace: vi.fn().mockRejectedValue(new Error('none')) } }));
vi.mock('@/services/mistakeService', () => ({ mistakeService: { create: vi.fn() } }));
vi.mock('@/services/jobService', () => ({
  jobService: {
    poll: vi.fn(async (_id: string, o: { onUpdate?: (j: unknown) => void }) => {
      const j = { id: 'j1', kind: 'MARKING', state: 'DONE', step: 'COACH', stepIndex: 6, totalSteps: 6, error: null, paperId: 'p1' };
      o.onUpdate?.(j);
      return j;
    }),
    getResult: vi.fn().mockResolvedValue({
      schemeSource: 'UPLOADED',
      totalAwarded: 2,
      totalAvailable: 5,
      percent: 40,
      perQuestion: [{ questionId: 'q1', label: '1', awarded: 2, max: 5, schemeLines: ['M1 a', 'A1 b'], reasons: ['M1 earned'], feedback: 'Check the sign.', confidence: 0.9, flags: [] }],
      coach: { summary: '', practiceTopics: [], diagrams: [] },
    }),
  },
}));

import JobViewV2 from '../flow/JobViewV2';

beforeEach(() => {
  // a wide shell: not a phone, so the why-panel (which holds the add-to-notebook button, which toasts) renders inline
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as never;
});
afterEach(cleanup);

describe('/jobs/[id] result in the v2 flow shell', () => {
  it('renders the result with the inline why-panel and add-to-notebook (needs the toast provider the shell supplies)', async () => {
    render(<JobViewV2 jobId="j1" />);
    expect(await screen.findByTestId('result-v2')).toBeTruthy();
    expect(await screen.findByTestId('why-inline')).toBeTruthy();
    expect(screen.getByTestId('add-to-notebook')).toBeTruthy(); // the panel's button
    expect(screen.getAllByTestId('row-add-to-notebook').length).toBeGreaterThan(0); // and one on each row that lost marks
  });
  it('the button on the row opens the notebook form in the panel', async () => {
    render(<JobViewV2 jobId="j1" />);
    await screen.findByTestId('why-inline');
    expect(screen.queryByTestId('notebook-form')).toBeNull();
    fireEvent.click(screen.getAllByTestId('row-add-to-notebook')[0]);
    expect(await screen.findByTestId('notebook-form')).toBeTruthy();
  });
});
