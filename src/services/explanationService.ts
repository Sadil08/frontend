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
}

/** The button shows only where the backend has video switched on too. */
export const explanationsOn = () => process.env.NEXT_PUBLIC_AI_VIDEO === '1';

export const explanationService = {
  create: (body: { paperId: number; questionId: number; notes?: string }) =>
    request<Explanation>(() => apiClient.post('/api/explanations', body, { silent: true, timeout: 150_000 })),
};
