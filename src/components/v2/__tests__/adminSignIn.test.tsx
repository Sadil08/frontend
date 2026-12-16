// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as auth from '@/services/authService';
import AuthFormV2 from '../auth/AuthFormV2';

const push = vi.fn();
const setAuth = vi.fn().mockResolvedValue({ role: 'ADMIN' });
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }), usePathname: () => '/login' }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login: setAuth, user: null, loading: false }) }));
vi.mock('@/components/GoogleSignInButton', () => ({ default: () => null }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function signIn() {
  render(<AuthFormV2 isRegister={false} />);
  type(/email address/i, 'boss@example.test');
  type(/^password/i, 'a-long-password');
  click('Sign in');
}

const wrong = (status: number, error: string) => Object.assign(new Error('x'), { response: { status, data: { error } } });

describe('an admin signing in', () => {
  it('sets up the authenticator, is shown the backup codes once, and only then is signed in', async () => {
    vi.spyOn(auth, 'login').mockResolvedValue({
      mfaRequired: true,
      challenge: 'c1',
      setup: { secret: 'ABCDEFGHIJKLMNOP', uri: 'otpauth://totp/Edify:boss?secret=ABCDEFGHIJKLMNOP' },
    });
    const verify = vi.spyOn(auth, 'verifyMfa').mockResolvedValue({ token: 't1', recoveryCodes: ['AAAAA-BBBBB', 'CCCCC-DDDDD'] });
    signIn();

    await screen.findByText('ABCD EFGH IJKL MNOP');
    expect(screen.getByRole('link', { name: /open in authenticator app/i }).getAttribute('href')).toContain('otpauth://');
    type(/code from the app/i, ' 123 456 ');
    click('Confirm');

    await screen.findByText('AAAAA-BBBBB');
    expect(verify).toHaveBeenCalledWith('c1', '123456');
    expect(setAuth).not.toHaveBeenCalled();
    click('I have saved these codes');
    await waitFor(() => expect(setAuth).toHaveBeenCalledWith('t1'));
    await waitFor(() => expect(push).toHaveBeenCalled());
  });

  it('asks only for a code afterwards, and says when it is wrong', async () => {
    vi.spyOn(auth, 'login').mockResolvedValue({ mfaRequired: true, challenge: 'c2' });
    vi.spyOn(auth, 'verifyMfa').mockRejectedValueOnce(wrong(400, 'That code is not right.')).mockResolvedValue({ token: 't2' });
    signIn();

    await screen.findByLabelText(/code from the app/i);
    expect(screen.queryByRole('link', { name: /open in authenticator app/i })).toBeNull();
    type(/code from the app/i, '000000');
    click('Confirm');
    await screen.findByText(/that code is not right/i);
    type(/code from the app/i, '111111');
    click('Confirm');
    await waitFor(() => expect(setAuth).toHaveBeenCalledWith('t2'));
  });

  it('goes back to the password when the sign-in has expired', async () => {
    vi.spyOn(auth, 'login').mockResolvedValue({ mfaRequired: true, challenge: 'c3' });
    vi.spyOn(auth, 'verifyMfa').mockRejectedValue(wrong(400, 'This sign-in has expired. Enter your email and password again.'));
    signIn();

    await screen.findByLabelText(/code from the app/i);
    type(/code from the app/i, '000000');
    click('Confirm');

    await screen.findByText(/took too long/i);
    expect(screen.getByLabelText(/^password/i)).toBeTruthy();
  });
});
