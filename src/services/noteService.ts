import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export type NoteBlock =
  | { id: string; type: 'PAGE' }
  | { id: string; type: 'TEXT'; text: string }
  | { id: string; type: 'INK'; strokesJson: string }
  | { id: string; type: 'IMAGE'; fileId: string; caption: string }
  | { id: string; type: 'QUESTION'; paperId: number; questionId: number; label?: string; text?: string; gone?: boolean };

export interface NoteSummary {
  id: string;
  title: string;
  updatedAt: string;
  /** Absent from an older server. */
  pageCount?: number;
  /** The paper this notepad's first question is from. Absent from an older server, or when it has none. */
  paperName?: string | null;
}

export interface Note extends NoteSummary {
  blocks: NoteBlock[];
  version: number;
}

/** What a student's cropped note pictures use and cost (text and handwriting are always free). */
export interface StorageMeter {
  usedBytes: number;
  freeBytes: number;
  blockBytes: number;
  blockCredits: number;
  /** What keeping the pictures costs each month, in AI credits; 0 while under the free allowance. */
  monthlyCredits: number;
  balance: number;
  over: boolean;
  /** Over the allowance and the balance would not cover the monthly charge. */
  lowBalance: boolean;
  nextChargeOn: string;
}

/** What marking found for one question block of a note. */
export interface NoteResult {
  awarded: number;
  max: number;
  jobId: string;
  reasons: string[];
  feedback: string;
  /** What the student wrote, as confirmed before marking. */
  answer: string;
}

export const noteService = {
  storage: () => request<StorageMeter>(() => apiClient.get('/api/notes/storage', { silent: true })),
  /** Marked result per question block id; blocks without a finished marking are absent. */
  results: (id: string) => request<Record<string, NoteResult>>(() => apiClient.get(`/api/notes/${id}/results`, { silent: true })),
  list: (q?: string) => request<NoteSummary[]>(() => apiClient.get('/api/notes', { params: q ? { q } : {} })),
  get: (id: string) => request<Note>(() => apiClient.get(`/api/notes/${id}`)),
  create: (title: string, blocks: NoteBlock[] = []) => request<Note>(() => apiClient.post('/api/notes', { title, blocks })),
  /** 409 (someone saved since `version`) surfaces as ConflictError. */
  save: (id: string, body: { title: string; blocks: NoteBlock[]; version: number }) =>
    request<Note>(() => apiClient.put(`/api/notes/${id}`, body, { silent: true })),
  remove: async (id: string): Promise<void> => {
    await request(() => apiClient.delete(`/api/notes/${id}`));
  },
};
