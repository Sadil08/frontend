// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const refresh = vi.fn();
let role = 'STUDENT';
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role }, refresh }) }));
vi.mock('@/services/enrolmentService', () => ({
  enrolmentService: { invitations: vi.fn(), accept: vi.fn(), decline: vi.fn(), leaveSchool: vi.fn() },
}));

import { enrolmentService } from '@/services/enrolmentService';
import { Invitations, LeaveSchool } from '../Membership';

const svc = vi.mocked(enrolmentService);

beforeEach(() => {
  vi.clearAllMocks();
  role = 'STUDENT';
});
afterEach(cleanup);

describe('school invitations', () => {
  it('shows nothing when there is none', async () => {
    svc.invitations.mockResolvedValue([]);
    const { container } = render(<Invitations />);
    await vi.waitFor(() => expect(svc.invitations).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });

  it('says who is asking, and joins only when the student accepts', async () => {
    svc.invitations.mockResolvedValue([{ id: 5, schoolName: 'Hill School', className: 'Maths' }]);
    svc.accept.mockResolvedValue(undefined);
    const changed = vi.fn();
    render(<Invitations onChange={changed} />);
    expect(await screen.findByText(/Hill School/)).toBeTruthy();
    expect(svc.accept).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Accept Maths at Hill School' }));
    expect(svc.accept).toHaveBeenCalledWith(5);
    expect(refresh).toHaveBeenCalled();
    expect(changed).toHaveBeenCalled();
  });

  it('can be declined, and explains a refusal', async () => {
    svc.invitations.mockResolvedValue([{ id: 5, schoolName: 'Hill School', className: 'Maths' }]);
    svc.accept.mockRejectedValue(new Error('no'));
    svc.decline.mockResolvedValue(undefined);
    render(<Invitations />);
    await userEvent.click(await screen.findByRole('button', { name: 'Accept Maths at Hill School' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/another school/);
    await userEvent.click(screen.getByRole('button', { name: 'Decline Maths at Hill School' }));
    expect(svc.decline).toHaveBeenCalledWith(5);
  });
});

describe('leaving a school', () => {
  it('is offered to a school student only, and asks first', async () => {
    const { container } = render(<LeaveSchool />);
    expect(container.textContent).toBe('');
    cleanup();
    role = 'SCHOOL_STUDENT';
    svc.leaveSchool.mockResolvedValue(undefined);
    render(<LeaveSchool />);
    await userEvent.click(screen.getByRole('button', { name: 'Leave school' }));
    expect(svc.leaveSchool).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, leave' }));
    expect(svc.leaveSchool).toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });
});
