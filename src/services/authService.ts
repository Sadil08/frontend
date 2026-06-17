import apiClient from '@/utils/apiClient';
import { JwtResponse, UserResponse, MeResponse } from '@/types';

export const login = async (email: string, password: string): Promise<JwtResponse> => {
  const response = await apiClient.post<JwtResponse>('/api/auth/login', { email, password });
  return response.data;
};

/** FE-A1.1: server-validated identity — the only trusted source of role/identity. */
export const getMe = async (): Promise<MeResponse> => {
  const response = await apiClient.get<MeResponse>('/api/auth/me');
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