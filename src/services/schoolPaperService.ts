import apiClient from '@/utils/apiClient';
import {
  SchoolPaperDto, SchoolQuestionDto, PaperType, QuestionType, SchoolAttemptReviewDto, AttemptAnswerReviewDto,
} from '@/types/school';

export interface CreatePaperBody {
  name: string;
  description?: string;
  type: PaperType;
}

export interface AddQuestionBody {
  text: string;
  type: QuestionType;
  marks?: number;
  correctAnswerText?: string;
}

export interface AssignBody {
  classId: number;
  examWindowStart?: string;
  examWindowEnd?: string;
  timeLimitMinutes?: number;
}

/** B1.4: SCHOOL_ADMIN/TEACHER paper authoring + lifecycle (/api/school/papers). */
export const schoolPaperService = {
  list: async (): Promise<SchoolPaperDto[]> =>
    (await apiClient.get<SchoolPaperDto[]>('/api/school/papers')).data,

  get: async (id: number): Promise<SchoolPaperDto> =>
    (await apiClient.get<SchoolPaperDto>(`/api/school/papers/${id}`)).data,

  questions: async (id: number): Promise<SchoolQuestionDto[]> =>
    (await apiClient.get<SchoolQuestionDto[]>(`/api/school/papers/${id}/questions`)).data,

  create: async (body: CreatePaperBody): Promise<SchoolPaperDto> =>
    (await apiClient.post<SchoolPaperDto>('/api/school/papers', body)).data,

  addQuestion: async (id: number, body: AddQuestionBody): Promise<SchoolQuestionDto> =>
    (await apiClient.post<SchoolQuestionDto>(`/api/school/papers/${id}/questions`, body)).data,

  approve: async (id: number): Promise<SchoolPaperDto> =>
    (await apiClient.post<SchoolPaperDto>(`/api/school/papers/${id}/approve`)).data,

  assign: async (id: number, body: AssignBody): Promise<SchoolPaperDto> =>
    (await apiClient.post<SchoolPaperDto>(`/api/school/papers/${id}/assign`, body)).data,

  releaseResults: async (id: number): Promise<SchoolPaperDto> =>
    (await apiClient.post<SchoolPaperDto>(`/api/school/papers/${id}/release-results`)).data,
};

/** Teacher review of submitted attempts + mark override (/api/school/attempts). */
export const attemptReviewService = {
  forPaper: async (paperId: number): Promise<SchoolAttemptReviewDto[]> =>
    (await apiClient.get<SchoolAttemptReviewDto[]>('/api/school/attempts', { params: { paperId } })).data,

  answers: async (attemptId: number): Promise<AttemptAnswerReviewDto[]> =>
    (await apiClient.get<AttemptAnswerReviewDto[]>(`/api/school/attempts/${attemptId}/answers`)).data,

  override: async (attemptId: number, mark: number, note: string): Promise<SchoolAttemptReviewDto> =>
    (await apiClient.post<SchoolAttemptReviewDto>(`/api/school/attempts/${attemptId}/override`, { mark, note })).data,
};
