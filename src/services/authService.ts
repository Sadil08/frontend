import apiClient from '@/utils/apiClient';
import { API_URL } from '@/utils/apiUrl';
import { CLIENT_HEADERS } from '@/utils/session';
import { JwtResponse, UserResponse, MeResponse } from '@/types';

export const login = async (email: string, password: string): Promise<JwtResponse> => {
  const response = await apiClient.post<JwtResponse>('/api/auth/login', { email, password });
  return response.data;
};

/** AUTH-1: asks the server to drop the session cookie. Kept alive so that leaving the page does not cancel it. */
export const logout = async (): Promise<void> => {
  await fetch(`${API_URL}/api/auth/logout`, { method: 'POST', keepalive: true, credentials: 'include', headers: CLIENT_HEADERS })
    .catch(() => undefined);
};

/** ADM-1: the second step of an admin's sign-in, with a code from the authenticator app or a backup code. */
export const verifyMfa = async (challenge: string, code: string): Promise<JwtResponse> => {
  const response = await apiClient.post<JwtResponse>('/api/auth/mfa', { challenge, code });
  return response.data;
};

/** FE-A1.1: server-validated identity — the only trusted source of role/identity. */
export const getMe = async (): Promise<MeResponse> => {
  const response = await apiClient.get<MeResponse>('/api/auth/me');
  return response.data;
};

/** C4.1: a teacher accepts a school invite — sets their name + password (token-gated). */
export const acceptInvite = async (token: string, name: string, password: string): Promise<UserResponse> => {
  const response = await apiClient.post<UserResponse>('/api/invites/accept', { token, name, password });
  return response.data;
};

export interface SignUpAge {
  country: string;
  birthYear: number;
  birthMonth: number;
  guardianAgreed: boolean;
}

export const register = async (email: string, password: string, name: string, referralCode?: string, age?: SignUpAge): Promise<UserResponse> => {
  const response = await apiClient.post<UserResponse>('/api/auth/register', { email, password, name, referralCode, ...age });
  return response.data;
};

/** Step two of sign-up: the code mailed to the new address. */
export const verifyEmail = async (email: string, code: string): Promise<void> => {
  await apiClient.post('/api/auth/verify-email', { email, code: code.trim() });
};

/** A new code for an unconfirmed account (guarded by the captcha, one a minute). */
export const resendVerification = async (email: string): Promise<void> => {
  await apiClient.post('/api/auth/resend-verification', { email });
};

/** The password was right but the email was never confirmed (the server marks this one refusal). */
export const isEmailNotVerified = (err: unknown): boolean =>
  (err as { response?: { data?: { emailNotVerified?: boolean } } })?.response?.data?.emailNotVerified === true;

export const forgotPassword = async (email: string): Promise<void> => {
  await apiClient.post('/api/auth/forgot-password', { email });
};

export const resetPassword = async (email: string, otp: string, newPassword: string): Promise<void> => {
  await apiClient.post('/api/auth/reset-password', { email, otp, newPassword });
};

export interface GoogleConfig {
  enabled: boolean;
  clientId: string;
}

/** Public: whether Google sign-in is switched on, and the (public) client id the button needs. */
export const getGoogleConfig = async (): Promise<GoogleConfig> => {
  const response = await apiClient.get<GoogleConfig>('/api/auth/google/config');
  return response.data;
};

/** Exchange a Google ID token for our own session token. The server verifies the Google token. */
export const googleLogin = async (idToken: string): Promise<JwtResponse> => {
  const response = await apiClient.post<JwtResponse>('/api/auth/google', { idToken });
  return response.data;
};
