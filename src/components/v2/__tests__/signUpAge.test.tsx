// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as auth from '@/services/authService';
import { youngestAge } from '@/components/profile/BirthFields';
import AuthFormV2 from '../auth/AuthFormV2';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/register' }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login: vi.fn().mockResolvedValue({ role: 'STUDENT' }), user: null, loading: false }) }));
vi.mock('@/components/GoogleSignInButton', () => ({ default: () => null }));

beforeEach(() => {
  vi.spyOn(auth, 'register').mockResolvedValue({} as never);
  vi.spyOn(auth, 'login').mockResolvedValue({} as never);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const create = () => fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
const year = new Date().getFullYear();

function fill(born: number) {
  render(<AuthFormV2 isRegister />);
  type(/your name/i, 'Sam');
  type(/email address/i, 'sam@example.test');
  type(/^password/i, 'a-long-password');
  type(/^country/i, 'GB');
  type(/month you were born/i, '1');
  type(/year you were born/i, String(born));
}

describe('age at sign-up', () => {
  it('is asked for, and sent with the account', async () => {
    fill(year - 30);
    expect(screen.queryByRole('checkbox')).toBeNull();
    create();
    await waitFor(() => expect(auth.register).toHaveBeenCalledWith('sam@example.test', 'a-long-password', 'Sam', undefined,
      { country: 'GB', birthYear: year - 30, birthMonth: 1, guardianAgreed: false }));
  });
  it('under 18 cannot sign up without the parent tick', async () => {
    fill(year - 15);
    create();
    expect((await screen.findByRole('alert')).textContent).toMatch(/parent or guardian/i);
    expect(auth.register).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    create();
    await waitFor(() => expect(auth.register).toHaveBeenCalled());
  });
  it('will not send an account with no birth date', () => {
    render(<AuthFormV2 isRegister />);
    type(/your name/i, 'Sam');
    type(/email address/i, 'sam@example.test');
    type(/^password/i, 'a-long-password');
    create();
    expect(auth.register).not.toHaveBeenCalled();
  });
  it('counts a birthday as the end of its month, as the server does', () => {
    expect(youngestAge(2008, 12, new Date(2026, 11, 16))).toBe(17);
    expect(youngestAge(2008, 11, new Date(2026, 11, 16))).toBe(18);
  });
});
