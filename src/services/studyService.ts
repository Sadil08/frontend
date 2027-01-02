import apiClient from '@/utils/apiClient';
import type { ExamQuestion, Step } from '@/content/lessons';

export interface StudySummary { slug: string; number: number; title: string; summary: string; minutes: number; free: boolean }
export interface StudySubject { id: string; exam: string; title: string; unlocked: boolean; lessons: StudySummary[] }
export interface StudyCatalog { enabled: boolean; priceCredits: number; subjects: StudySubject[] }
export interface StudyLessonContent {
  title: string;
  summary: string;
  minutes: number;
  goals: string[];
  notes: { heading: string; body: string[] }[];
  formulae: { formula: string; given_in_exam: boolean; note?: string }[];
  worked: { question: string; solution: string[] }[];
  traps: { mistake: string; fix: string }[];
  steps: Step[];
  practice: { question: string; answer: string; solution: string[]; level: string }[];
  exam: ExamQuestion[];
}

const CLOSED: StudyCatalog = { enabled: false, priceCredits: 0, subjects: [] };

export const studyService = {
  /** A server without the library, or one that cannot be reached, is simply closed. */
  catalog: (): Promise<StudyCatalog> =>
    apiClient.get<StudyCatalog>('/api/study', { silent: true }).then((r) => (r.data?.enabled ? r.data : CLOSED)).catch(() => CLOSED),
  lesson: (subject: string, slug: string): Promise<StudyLessonContent> =>
    apiClient.get<StudyLessonContent>(`/api/study/${subject}/${slug}`, { silent: true }).then((r) => r.data),
  unlock: (subject: string): Promise<void> => apiClient.post(`/api/study/${subject}/unlock`, {}, { silent: true }).then(() => undefined),
};
