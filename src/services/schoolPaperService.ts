import apiClient from '@/utils/apiClient';
import { shrinkForUpload, COMPRESSION_PRESETS } from '@/utils/imageCompressor';
import {
  SchoolPaperDto, SchoolQuestionDto, PaperType, QuestionType, SchoolAttemptReviewDto, AttemptAnswerReviewDto, MarkChangeDto,
} from '@/types/school';

export interface CreatePaperBody {
  name: string;
  description?: string;
  type: PaperType;
}

export interface McqOptionInput {
  text: string;
  correct: boolean;
}

export interface AddQuestionBody {
  text: string;
  type: QuestionType;
  marks?: number;
  correctAnswerText?: string;
  imageUrl?: string;
  modelAnswerImageUrl?: string;
  options?: McqOptionInput[];
}

export interface ExtractResult {
  imageUrl: string;
  extractedText: string;
}

export interface UpdatePaperBody {
  name: string;
  description?: string;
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

  update: async (id: number, body: UpdatePaperBody): Promise<SchoolPaperDto> =>
    (await apiClient.put<SchoolPaperDto>(`/api/school/papers/${id}`, body)).data,

  addQuestion: async (id: number, body: AddQuestionBody): Promise<SchoolQuestionDto> =>
    (await apiClient.post<SchoolQuestionDto>(`/api/school/papers/${id}/questions`, body)).data,

  updateQuestion: async (id: number, questionId: number, body: AddQuestionBody): Promise<SchoolQuestionDto> =>
    (await apiClient.put<SchoolQuestionDto>(`/api/school/papers/${id}/questions/${questionId}`, body)).data,

  deleteQuestion: async (id: number, questionId: number): Promise<void> => {
    await apiClient.delete(`/api/school/papers/${id}/questions/${questionId}`);
  },

  /** Upload a question/model-answer image → stored + AI-extracted text. docType: 'question' | 'answer'. */
  extract: async (id: number, file: File, docType: 'question' | 'answer'): Promise<ExtractResult> => {
    const form = new FormData();
    form.append('file', await shrinkForUpload(file, COMPRESSION_PRESETS.QUESTION));
    const res = await apiClient.post<ExtractResult>(`/api/school/papers/${id}/extract`, form, {
      params: { docType },
    });
    return res.data;
  },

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

  retryAiMarking: async (attemptId: number): Promise<SchoolAttemptReviewDto> =>
    (await apiClient.post<SchoolAttemptReviewDto>(`/api/school/attempts/${attemptId}/ai-mark`)).data,

  history: async (attemptId: number): Promise<MarkChangeDto[]> =>
    (await apiClient.get<MarkChangeDto[]>(`/api/school/attempts/${attemptId}/history`)).data,

  override: async (attemptId: number, mark: number, note: string): Promise<SchoolAttemptReviewDto> =>
    (await apiClient.post<SchoolAttemptReviewDto>(`/api/school/attempts/${attemptId}/override`, { mark, note })).data,
};
