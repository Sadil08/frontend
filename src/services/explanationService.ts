import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface Scene {
  say: string;
  lines: string[];
  points?: [number, number][];
}

export interface Explanation {
  id: string;
  questionId: number;
  script: { title: string; scenes: Scene[] };
  creditsCharged?: number;
}

/** About what it will cost, what must be free to start it, and what the student has (AI credits). */
export interface Estimate {
  credits: number;
  holdCredits: number;
  balance: number;
}

/** The button shows only where the backend has video switched on too. */
export const explanationsOn = () => process.env.NEXT_PUBLIC_AI_VIDEO === '1';

export const explanationService = {
  estimate: (body: { paperId: number; questionId: number; notes?: string }) =>
    request<Estimate>(() => apiClient.post('/api/explanations/estimate', body, { silent: true })),
  create: (body: { paperId: number; questionId: number; notes?: string }) =>
    request<Explanation>(() => apiClient.post('/api/explanations', body, { silent: true, timeout: 150_000 })),
};
