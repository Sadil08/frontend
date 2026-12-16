// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const join = vi.hoisted(() => vi.fn());
vi.mock('@/services/enrolmentService', () => ({ enrolmentService: { join } }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ refresh: vi.fn() }) }));
vi.mock('@/components/school/Membership', () => ({ Invitations: () => null }));
vi.mock('@/components/v2student/legacy/StudentPage', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import StudentJoinPage from '../page';

afterEach(cleanup);

async function submit() {
  render(<StudentJoinPage />);
  await userEvent.type(screen.getByLabelText('Class code'), 'abcde23456');
  await userEvent.click(screen.getByRole('button', { name: 'Request to join' }));
}

describe('join a class', () => {
  it('tells a student who tried too often to wait, not that the code is wrong', async () => {
    join.mockRejectedValue({ response: { status: 429 } });
    await submit();
    expect(await screen.findByText(/Too many tries/)).toBeTruthy();
    expect(screen.queryByText(/Invalid class code/)).toBeNull();
  });

  it('says the code is wrong otherwise', async () => {
    join.mockRejectedValue({ response: { status: 400 } });
    await submit();
    expect(await screen.findByText(/Invalid class code/)).toBeTruthy();
  });
});
