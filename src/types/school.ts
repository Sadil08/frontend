/** School-tier domain types (mirror the backend DTOs). */

export interface SchoolClassDto {
  id: number;
  schoolId: number;
  teacherId: number | null;
  teacherIds: number[];
  name: string;
  subject?: string;
  yearGroup?: string;
  classCode: string;
}

export interface SchoolClassCreate {
  name: string;
  subject?: string;
  yearGroup?: string;
  teacherId?: number | null;
}

export type EnrolmentStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'REMOVED';

export interface SchoolEnrolmentDto {
  id: number;
  classId: number;
  studentId: number;
  studentName?: string;
  studentEmail?: string;
  status: EnrolmentStatus;
}

export interface SchoolTeacherDto {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface SchoolInviteDto {
  id: number;
  email: string;
  role: string;
  status: string;
  token: string;
  expiresAt: string;
}

export type PaperType = 'MCQ' | 'ESSAY' | 'MIXED';
export type QuestionType = 'MCQ' | 'ESSAY';
export type SchoolPaperStatus = 'DRAFT' | 'APPROVED' | 'ASSIGNED';

export interface SchoolPaperDto {
  id: number;
  schoolId: number;
  classId: number | null;
  name: string;
  description?: string;
  type: PaperType;
  status: SchoolPaperStatus;
  timeLimitMinutes?: number | null;
  examWindowStart?: string | null;
  examWindowEnd?: string | null;
  resultsReleased: boolean;
}

export interface SchoolQuestionDto {
  id: number;
  text: string;
  type: QuestionType;
  marks?: number;
  correctAnswerText?: string;
}

export interface SchoolAttemptDto {
  id: number;
  studentId: number;
  schoolPaperId: number;
  status: string;
  effectiveMark?: number | null;
  startedAt?: string | null;
}

export interface StudentAttemptResultDto {
  attemptId: number;
  status: string;
  released: boolean;
  mark?: number | null;
}

/** One question + the student's answer for the teacher review drawer (incl. marking scheme). */
export interface AttemptAnswerReviewDto {
  questionId: number;
  questionText?: string;
  maxMarks?: number | null;
  markingScheme?: string | null;
  answerText?: string | null;
  imageUrl?: string | null;
  aiMark?: number | null;
  aiFeedback?: string | null;
}

/** Teacher-facing attempt review row (enriched with student identity). */
export interface SchoolAttemptReviewDto {
  id: number;
  studentId: number;
  studentName?: string;
  studentEmail?: string;
  schoolPaperId: number;
  status: string;
  aiMark?: number | null;
  teacherOverrideMark?: number | null;
  teacherOverrideNote?: string | null;
  effectiveMark?: number | null;
  timeTakenMinutes?: number | null;
}
