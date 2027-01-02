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

export interface Marked { awarded: number; max: number; lines: string[]; reasons: string[]; evidence: number[]; feedback: string }
export interface QuestionState { used: number; best: number; max: number; last: Marked }
export interface LessonWork { attemptsAllowed: number; marked: string[]; parts: string[]; questions: Record<string, QuestionState> }
export interface LessonProgress {
  subjectId: string; slug: string; title: string; partsDone: number; partsTotal: number;
  questionsTried: number; questionsTotal: number; marks: number; marksTried: number;
}

const CLOSED: StudyCatalog = { enabled: false, priceCredits: 0, subjects: [] };

export const studyService = {
  /** A server without the library, or one that cannot be reached, is simply closed. */
  catalog: (): Promise<StudyCatalog> =>
    apiClient.get<StudyCatalog>('/api/study', { silent: true }).then((r) => (r.data?.enabled ? r.data : CLOSED)).catch(() => CLOSED),
  lesson: (subject: string, slug: string): Promise<StudyLessonContent> =>
    apiClient.get<StudyLessonContent>(`/api/study/${subject}/${slug}`, { silent: true }).then((r) => r.data),
  work: (subject: string, slug: string): Promise<LessonWork> =>
    apiClient.get<LessonWork>(`/api/study/${subject}/${slug}/work`, { silent: true }).then((r) => r.data),
  finishPart: (subject: string, slug: string, part: string): Promise<void> =>
    apiClient.put(`/api/study/${subject}/${slug}/parts/${part}`, {}, { silent: true }).then(() => undefined),
  /** Reading handwriting and marking it takes a while. */
  mark: (subject: string, slug: string, key: string, image: string): Promise<Marked> =>
    apiClient.post<Marked>(`/api/study/${subject}/${slug}/questions/${key}/mark`, { image }, { silent: true, timeout: 120000 }).then((r) => r.data),
  progress: (): Promise<LessonProgress[]> => apiClient.get<LessonProgress[]>('/api/study-progress', { silent: true }).then((r) => r.data),
  unlock: (subject: string): Promise<void> => apiClient.post(`/api/study/${subject}/unlock`, {}, { silent: true }).then(() => undefined),
};
