import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

/** A ready-made animation; the server has checked every number in it. */
export type Show =
  | { type: 'balance'; stage: 'puzzle' | 'balance' | 'remove' | 'share' | 'open' | 'check'; a: number; b: number; c: number; variable: string }
  | { type: 'numberline'; start: number; jumps: number[]; drawn?: number }
  | { type: 'angles'; shape: 'triangle' | 'line'; known: number[]; missing: number; reveal?: 'no' | 'now' | 'done' };

export interface Scene {
  say: string;
  lines: string[];
  points?: [number, number][];
  show?: Show;
  /** True when a voice was made for this line; {@code seconds} is how long it lasts. */
  audio?: boolean;
  seconds?: number;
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
  /** The video already made for this question, if any. */
  latest: (paperId: number, questionId: number) =>
    request<Explanation | ''>(() => apiClient.get('/api/explanations', { params: { paperId, questionId }, silent: true })).then((e) => e || null),
  audio: (id: string, scene: number) =>
    request<Blob>(() => apiClient.get(`/api/explanations/${id}/audio/${scene}`, { responseType: 'blob', silent: true })),
  create: (body: { paperId: number; questionId: number; notes?: string }) =>
    request<Explanation>(() => apiClient.post('/api/explanations', body, { silent: true, timeout: 200_000 })),
};
