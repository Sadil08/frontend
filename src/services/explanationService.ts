import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';
import { notifyCreditsChanged } from '@/components/credits/events';

export type Point = [number, number];

/** A graph whose every point the server calculated from a formula. */
export interface GraphShow {
  type: 'graph';
  x: Point;
  y: Point;
  /** Same scale on both axes (polar curves). */
  equal: boolean;
  curves: { label: string; paths: Point[][] }[];
  asymptotes?: { label: string; from: Point; to: Point; old?: boolean }[];
  marks: { x: number; y: number; label: string; old?: boolean }[];
  shade?: Point[];
  /** How many of the curves were already drawn in the scene before. */
  drawn?: number;
  /** The value given to a constant, e.g. "a = 2". */
  note?: string;
}

export type MechanicsShow = {
  /** The same diagram as the scene before: draw it finished. */
  settled?: boolean;
} & (
  | { type: 'forces'; support: 'none' | 'floor' | 'incline' | 'string'; angle?: number; string?: number; forces: { label: string; dir: number }[] }
  | { type: 'circle'; plane: 'vertical' | 'horizontal'; centre: string; angle?: number; from?: number; to?: number; slack?: boolean; forces: string[] }
  | { type: 'projectile'; time: number; particles: { label: string; path: Point[] }[]; meet?: { x: number; y: number } }
  | { type: 'collision'; stage: 'before' | 'after'; spheres: { label: string; mass: string; v: string; angle: number }[] }
);

/** A ready-made animation; the server has checked every number in it. */
export type Show =
  | GraphShow
  | MechanicsShow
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
  /** Null for a video made from a note. */
  questionId: number | null;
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

/** The narrators a student can choose between (the server ignores any other name). */
export const VOICES = [
  { id: 'Sulafat', label: 'Warm' },
  { id: 'Achird', label: 'Friendly' },
  { id: 'Aoede', label: 'Light' },
] as const;
const VOICE_KEY = 'edify.voice';
export const savedVoice = (): string => {
  try {
    const v = typeof window === 'undefined' ? null : window.localStorage.getItem(VOICE_KEY);
    return VOICES.some((x) => x.id === v) ? (v as string) : VOICES[0].id;
  } catch {
    return VOICES[0].id;
  }
};
export const saveVoice = (v: string) => {
  try {
    window.localStorage.setItem(VOICE_KEY, v);
  } catch {
    // not remembered; the choice still applies now
  }
};

/** One line of a notepad's video shelf. */
export interface VideoItem {
  id: string;
  title: string;
  createdAt: string;
  creditsCharged?: number;
}

export const explanationService = {
  /** Every video made from a notepad, newest first. */
  noteAll: (noteId: string) => request<VideoItem[]>(() => apiClient.get(`/api/explanations/note/${noteId}/all`, { silent: true })),
  get: (id: string) => request<Explanation>(() => apiClient.get(`/api/explanations/${id}`, { silent: true })),
  rename: (id: string, title: string) => request<VideoItem>(() => apiClient.patch(`/api/explanations/${id}`, { title }, { silent: true })),
  remove: (id: string) => request<void>(() => apiClient.delete(`/api/explanations/${id}`, { silent: true })),
  estimate: (body: { paperId: number; questionId: number; notes?: string; jobId?: string }) =>
    request<Estimate>(() => apiClient.post('/api/explanations/estimate', body, { silent: true })),
  /** The video already made for this question, if any. */
  latest: (paperId: number, questionId: number, jobId?: string) =>
    request<Explanation | ''>(() => apiClient.get('/api/explanations', { params: { paperId, questionId, jobId }, silent: true })).then((e) => e || null),
  audio: (id: string, scene: number) =>
    request<Blob>(() => apiClient.get(`/api/explanations/${id}/audio/${scene}`, { responseType: 'blob', silent: true })),
  /** With {@code jobId} the video explains that student's marked answer; without it, the question alone. */
  noteEstimate: (noteId: string) =>
    request<Estimate>(() => apiClient.post('/api/explanations/note/estimate', { noteId }, { silent: true })),
  noteLatest: (noteId: string) =>
    request<Explanation | ''>(() => apiClient.get(`/api/explanations/note/${noteId}`, { silent: true })).then((e) => e || null),
  /** A video teaching the typed text and questions of the saved note. */
  noteCreate: (noteId: string, voice?: string, maxCredits?: number) =>
    request<Explanation>(() => apiClient.post('/api/explanations/note', { noteId, voice, maxCredits }, { silent: true, timeout: 200_000 })).finally(notifyCreditsChanged),
  create: (body: { paperId: number; questionId: number; notes?: string; jobId?: string; voice?: string; maxCredits?: number }) =>
    request<Explanation>(() => apiClient.post('/api/explanations', body, { silent: true, timeout: 200_000 })).finally(notifyCreditsChanged),
};
