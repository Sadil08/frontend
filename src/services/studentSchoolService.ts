import apiClient from '@/utils/apiClient';
import { shrinkForUpload, COMPRESSION_PRESETS } from '@/utils/imageCompressor';
import {
  SchoolClassDto, SchoolPaperDto, SchoolQuestionDto, SchoolAttemptDto, StudentAttemptResultDto,
} from '@/types/school';

/** B1.7: SCHOOL_STUDENT views (classes, assigned papers) + the attempt flow. */
export const studentSchoolService = {
  myClasses: async (): Promise<SchoolClassDto[]> =>
    (await apiClient.get<SchoolClassDto[]>('/api/student/classes')).data,

  assignedPapers: async (classId: number): Promise<SchoolPaperDto[]> =>
    (await apiClient.get<SchoolPaperDto[]>('/api/student/papers', { params: { classId } })).data,

  /** Single paper metadata (exam window, time limit) for the attempt screen. */
  paper: async (paperId: number): Promise<SchoolPaperDto> =>
    (await apiClient.get<SchoolPaperDto>(`/api/student/papers/${paperId}`)).data,

  /** Questions to attempt — WITHOUT the marking scheme (student-safe view). */
  questions: async (paperId: number): Promise<SchoolQuestionDto[]> =>
    (await apiClient.get<SchoolQuestionDto[]>(`/api/student/papers/${paperId}/questions`)).data,

  start: async (paperId: number): Promise<SchoolAttemptDto> =>
    (await apiClient.post<SchoolAttemptDto>('/api/student/attempts/start', { paperId })).data,

  /** Answers already on the server, to refill the form after a reload. */
  savedAnswers: async (attemptId: number):
      Promise<{ questionId: number; answerText: string | null; selectedOptionId: number | null }[]> =>
    (await apiClient.get(`/api/student/attempts/${attemptId}/answers`)).data,

  answer: async (attemptId: number, questionId: number, answerText: string,
      selectedOptionId?: number): Promise<void> => {
    await apiClient.post(`/api/student/attempts/${attemptId}/answers`,
      { questionId, answerText, selectedOptionId },
      { silent: true }); // the exam screen shows its own "not saved" state
  },

  /** Upload a handwritten answer image; returns the AI-extracted text (and stored image URL). */
  answerImage: async (attemptId: number, questionId: number, file: File):
      Promise<{ questionId: number; imageUrl: string; extractedText: string }> => {
    const form = new FormData();
    form.append('file', await shrinkForUpload(file, COMPRESSION_PRESETS.ANSWER));
    const res = await apiClient.post(`/api/student/attempts/${attemptId}/answers/image`, form, {
      params: { questionId },
    });
    return res.data;
  },

  submit: async (attemptId: number): Promise<SchoolAttemptDto> =>
    (await apiClient.post<SchoolAttemptDto>(`/api/student/attempts/${attemptId}/submit`)).data,

  result: async (attemptId: number): Promise<StudentAttemptResultDto> =>
    (await apiClient.get<StudentAttemptResultDto>(`/api/student/attempts/${attemptId}/result`)).data,
};

export type { SchoolQuestionDto };
