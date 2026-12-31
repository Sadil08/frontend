import apiClient from '@/utils/apiClient';
import { mapApiError } from './apiErrors';
import { absoluteUrl } from './uploadService';

export interface CommunityImage { id: string; url: string }
export interface QuestionSummary {
  id: number; title: string; excerpt: string; board: string | null; level: string | null; subject: string | null;
  paperCode: string | null; questionRef: string | null; topic: string | null; author: string; score: number;
  answers: number; answered: boolean; hasImages: boolean; createdAt: string;
}
export interface QuestionPage { items: QuestionSummary[]; page: number; more: boolean }
export interface CommunityComment { id: number; author: string; body: string; mine: boolean; hidden: boolean; createdAt: string }
export interface CommunityAnswer {
  id: number; author: string; body: string; images: CommunityImage[]; score: number; voted: boolean; accepted: boolean;
  mine: boolean; hidden: boolean; comments: CommunityComment[]; createdAt: string;
}
export interface CommunityQuestion {
  id: number; title: string; body: string; board: string | null; level: string | null; subject: string | null;
  paperCode: string | null; questionRef: string | null; topic: string | null; author: string; images: CommunityImage[];
  score: number; voted: boolean; mine: boolean; hidden: boolean; answers: CommunityAnswer[]; createdAt: string;
}
export interface CommunityMe { nickname: string | null; blocked: string | null; admin: boolean }
export interface Flagged {
  type: PostType; id: number; questionId: number; author: string; authorId: number; text: string; hidden: boolean;
  reports: number; reasons: string | null; images: CommunityImage[]; createdAt: string;
}
export type PostType = 'question' | 'answer' | 'comment';
export interface ListParams {
  board?: string; level?: string; subject?: string; q?: string; unanswered?: boolean; mine?: boolean; sort?: string; page?: number;
}
export interface NewQuestion {
  title: string; body: string; board?: string; level?: string; subject?: string; paperCode?: string; questionRef?: string;
  topic?: string; imageIds: string[]; notifyMe: boolean;
}

export const BOARDS: [string, string][] = [['CAMBRIDGE', 'Cambridge'], ['EDEXCEL', 'Edexcel'], ['OTHER', 'Other board']];
export const LEVELS: [string, string][] = [['O_LEVEL', 'O Level'], ['IGCSE', 'IGCSE / International GCSE'], ['AS_A_LEVEL', 'AS and A Level'], ['OTHER', 'Other level']];
export const SUBJECTS = ['Mathematics', 'Further Mathematics', 'Physics', 'Chemistry', 'Biology'];
const label = (list: [string, string][], v: string | null) => list.find(([k]) => k === v)?.[1];

/** The tags shown on a question, in the order a student thinks of them. */
export function tagsOf(q: Pick<QuestionSummary, 'board' | 'level' | 'subject' | 'paperCode' | 'questionRef' | 'topic'>): string[] {
  return [label(BOARDS, q.board), label(LEVELS, q.level), q.subject, q.paperCode, q.questionRef && `Question ${q.questionRef}`, q.topic]
    .filter((x): x is string => !!x);
}

/** The server writes these messages for the writer (the quick check, limits, nicknames), so they are shown as they are. */
export function reasonOf(error: unknown): string {
  const data = (error as { response?: { status?: number; data?: { error?: unknown } } })?.response;
  const reason = data?.data?.error;
  if ((data?.status === 400 || data?.status === 429) && typeof reason === 'string') return reason;
  return mapApiError(error).message;
}

const images = (list: CommunityImage[]) => list.map((i) => ({ ...i, url: absoluteUrl(i.url) }));
const quiet = { silent: true };
const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);
const BASE = '/api/community';

export const communityService = {
  list: (p: ListParams) => data<QuestionPage>(apiClient.get(`${BASE}/questions`, { params: p, ...quiet })),
  get: (id: number) => data<CommunityQuestion>(apiClient.get(`${BASE}/questions/${id}`, quiet)).then((q) => ({
    ...q, images: images(q.images), answers: q.answers.map((a) => ({ ...a, images: images(a.images) })),
  })),
  me: () => data<CommunityMe>(apiClient.get(`${BASE}/me`, quiet)),
  setNickname: (nickname: string) => data<CommunityMe>(apiClient.put(`${BASE}/me`, { nickname }, quiet)),
  ask: (q: NewQuestion) => data<{ id: number }>(apiClient.post(`${BASE}/questions`, q, quiet)),
  answer: (questionId: number, body: string, imageIds: string[]) => apiClient.post(`${BASE}/questions/${questionId}/answers`, { body, imageIds }, quiet),
  comment: (answerId: number, body: string) => apiClient.post(`${BASE}/answers/${answerId}/comments`, { body }, quiet),
  vote: (type: 'question' | 'answer', id: number) => apiClient.post(`${BASE}/votes`, { type, id }, quiet),
  accept: (questionId: number, answerId: number | null) => apiClient.put(`${BASE}/questions/${questionId}/accepted`, { answerId }, quiet),
  report: (type: PostType, id: number, reason: string) => apiClient.post(`${BASE}/reports`, { type, id, reason }, quiet),
  remove: (type: PostType, id: number) => apiClient.delete(`${BASE}/${type}s/${id}`, quiet),
  flagged: () => data<Flagged[]>(apiClient.get('/api/admin/ops/community', quiet)).then((list) => list.map((f) => ({ ...f, images: images(f.images) }))),
  keep: (type: PostType, id: number) => apiClient.post(`/api/admin/ops/community/${type}/${id}/keep`, undefined, quiet),
  adminRemove: (type: PostType, id: number) => apiClient.delete(`/api/admin/ops/community/${type}/${id}`, quiet),
};
