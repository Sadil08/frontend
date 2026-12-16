import apiClient from '@/utils/apiClient';
import { JwtResponse, UserResponse, MeResponse } from '@/types';

export const login = async (email: string, password: string): Promise<JwtResponse> => {
  const response = await apiClient.post<JwtResponse>('/api/auth/login', { email, password });
  return response.data;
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

export const register = async (email: string, password: string, name: string, referralCode?: string): Promise<UserResponse> => {
  const response = await apiClient.post<UserResponse>('/api/auth/register', { email, password, name, referralCode });
  return response.data;
};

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
