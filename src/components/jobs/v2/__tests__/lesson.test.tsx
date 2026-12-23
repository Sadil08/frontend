// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '@/ui/v2';

vi.mock('@/services/mistakeService', () => ({ mistakeService: { create: vi.fn() } }));
import WhyPanel from '../WhyPanel';
import type { QuestionResult } from '@/types/marking';

afterEach(cleanup);

const base: QuestionResult = {
  questionId: '1',
  label: '1(a)',
  awarded: 1,
  max: 2,
  reasons: ['M1 earned: used the power rule', 'A1 lost: sign slip in the constant'],
  schemeLines: ['M1 for 3x^2', 'A1 for -9'],
  flags: [],
};

function show(q: QuestionResult) {
  render(
    <ToastProvider>
      <WhyPanel q={q} jobId="j1" saved={false} onSaved={() => undefined} headingId="h" />
    </ToastProvider>,
  );
}

describe('lesson on a lost mark', () => {
  it('shows what went wrong, how to do it and the rule to remember', () => {
    show({
      ...base,
      lesson: {
        steps: [{ reason: 1, wrong: 'You wrote $+9$ instead of $-9$.', fix: 'Subtract: $3x^2-9$.' }],
        remember: 'Check every sign.',
      },
    });
    const lesson = screen.getByTestId('lesson');
    expect(lesson.textContent).toContain('What went wrong');
    expect(lesson.textContent).toContain('How to do it');
    expect(lesson.textContent).toContain('sign slip');
    expect(screen.getByTestId('remember').textContent).toContain('Check every sign.');
    expect(lesson.querySelector('[data-math]')).toBeTruthy();
  });

  it('ignores a step that points at no real reason, and shows nothing without a lesson', () => {
    show({ ...base, lesson: { steps: [{ reason: 9, wrong: 'x', fix: 'y' }] } });
    expect(screen.queryByTestId('lesson')).toBeNull();
    cleanup();
    show(base);
    expect(screen.queryByTestId('lesson')).toBeNull();
  });
});
