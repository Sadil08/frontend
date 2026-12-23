// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as auth from '@/services/authService';
import AuthFormV2 from '../auth/AuthFormV2';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/register' }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login: vi.fn().mockResolvedValue({ role: 'STUDENT' }), user: null, loading: false }) }));
vi.mock('@/components/GoogleSignInButton', () => ({ default: () => null }));

beforeEach(() => {
  vi.spyOn(auth, 'register').mockResolvedValue({} as never);
  vi.spyOn(auth, 'login').mockResolvedValue({} as never);
  vi.spyOn(auth, 'verifyEmail').mockResolvedValue(undefined);
  vi.spyOn(auth, 'resendVerification').mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function signUp() {
  render(<AuthFormV2 isRegister />);
  type(/your name/i, 'Sam');
  type(/email address/i, 'sam@example.test');
  type(/^password/i, 'a-long-password');
  type(/^country/i, 'GB');
  type(/month you were born/i, '1');
  type(/year you were born/i, String(new Date().getFullYear() - 30));
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('email confirmation', () => {
  it('sign up asks for the mailed code and does not sign in yet', async () => {
    signUp();
    await screen.findByRole('heading', { name: /confirm your email/i });
    expect(auth.register).toHaveBeenCalled();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('the right code confirms, then signs in with the password still in the form', async () => {
    signUp();
    await screen.findByRole('heading', { name: /confirm your email/i });
    type(/confirmation code/i, '123456');
    fireEvent.click(screen.getByRole('button', { name: /confirm and sign in/i }));
    await waitFor(() => expect(auth.verifyEmail).toHaveBeenCalledWith('sam@example.test', '123456'));
    await waitFor(() => expect(auth.login).toHaveBeenCalledWith('sam@example.test', 'a-long-password'));
  });

  it('a wrong code shows the reason and does not sign in', async () => {
    vi.spyOn(auth, 'verifyEmail').mockRejectedValue({ response: { status: 400, data: { error: 'Invalid or expired code' } } });
    signUp();
    await screen.findByRole('heading', { name: /confirm your email/i });
    type(/confirmation code/i, '000000');
    fireEvent.click(screen.getByRole('button', { name: /confirm and sign in/i }));
    expect(await screen.findByText(/invalid or expired code/i)).toBeTruthy();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('a sign-in refused for no confirmation opens the code step, and a new code can be asked for', async () => {
    vi.spyOn(auth, 'login').mockRejectedValue({ response: { status: 403, data: { emailNotVerified: true } } });
    render(<AuthFormV2 isRegister={false} />);
    type(/email address/i, 'sam@example.test');
    type(/^password/i, 'a-long-password');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: /confirm your email/i });
    fireEvent.click(screen.getByRole('button', { name: /send a new code/i }));
    await waitFor(() => expect(auth.resendVerification).toHaveBeenCalledWith('sam@example.test'));
  });
});
