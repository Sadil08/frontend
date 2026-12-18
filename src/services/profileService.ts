import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export type ConsentStatus = 'NONE' | 'PENDING' | 'GIVEN' | 'DECLINED';

export interface Profile {
  country: string | null;
  birthYear: number | null;
  birthMonth: number | null;
  /** the age below which a parent must agree, where this student lives */
  consentAge: number;
  needsConsent: boolean;
  consentStatus: ConsentStatus;
  /** e.g. m***@example.com */
  parentEmailHint: string | null;
  /** true until country and age (and a parent's yes, if needed) are in */
  mustAct: boolean;
  reason: 'PROFILE_NEEDED' | 'CONSENT_NEEDED' | null;
  /** a student says when they were born once; only support can correct it */
  birthLocked: boolean;
}

/** Country codes the picker offers; "XX" is somewhere else. Mirrors the backend list. */
export const COUNTRIES = ['GB', 'US', 'BR', 'ES', 'FR', 'IT', 'DE', 'MY', 'LK', 'IN', 'XX'] as const;

export const profileService = {
  get: (silent = false) => request<Profile>(() => apiClient.get('/api/profile', { silent })),
  save: (body: { country: string; birthYear: number; birthMonth: number; guardianAgreed?: boolean }) =>
    request<Profile>(() => apiClient.put('/api/profile', body, { silent: true })),
  askParent: (parentEmail: string) =>
    request<Profile>(() => apiClient.post('/api/profile/consent/request', { parentEmail }, { silent: true })),
  /** A guess from the network, only to pre-fill the picker. Empty when unknown. */
  suggestion: async (): Promise<string | null> => {
    try {
      const r = await request<{ country?: string }>(() => apiClient.get('/api/profile/country-suggestion', { silent: true }));
      return r.country ?? null;
    } catch {
      return null;
    }
  },
  /** For the parent, who has no account: the one-time token is the credential. */
  consentInfo: (token: string) =>
    request<{ consentAge: number }>(() => apiClient.get('/api/consent/info', { params: { token }, silent: true })),
  answer: async (token: string, agree: boolean): Promise<void> => {
    await request(() => apiClient.post('/api/consent/answer', { token, agree }, { silent: true }));
  },
};
