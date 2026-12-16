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
  className?: string;
  status: EnrolmentStatus;
}

/** An invitation as the student sees it. */
export interface SchoolInvitation {
  id: number;
  schoolName: string;
  className: string;
}

/** An invitation still waiting, as the school sees it. */
export interface SentInvitation {
  id: number;
  email: string;
  sentAt: string;
}

/** ENROLLED: already a student of this school. INVITED: anyone else, account or not. */
export interface DirectEnrolResult {
  result: 'ENROLLED' | 'INVITED';
  email: string;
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

export interface McqOption {
  id: number;
  keyLabel?: string;
  text: string;
  correct?: boolean; // present only in the teacher view; never on the student endpoint
  orderIndex?: number;
}

export interface SchoolQuestionDto {
  id: number;
  text: string;
  type: QuestionType;
  marks?: number;
  correctAnswerText?: string;
  imageUrl?: string;
  // Teacher view only — never populated on the student-facing endpoint.
  modelAnswerImageUrl?: string;
  options?: McqOption[];
}

export interface SchoolAttemptDto {
  id: number;
  studentId: number;
  schoolPaperId: number;
  status: string;
  effectiveMark?: number | null;
  startedAt?: string | null;
  /** Time left, from the server. Only on the student's own start/resume. */
  secondsLeft?: number | null;
}

export interface StudentResultOption {
  id: number;
  keyLabel?: string;
  text: string;
  correct: boolean;
  selected: boolean;
}

export interface StudentAnswerResultDto {
  questionId: number;
  questionText?: string;
  type?: QuestionType;
  maxMarks?: number | null;
  marksAwarded?: number | null;
  answerText?: string | null;
  imageUrl?: string | null;
  aiFeedback?: string | null;
  correctAnswerText?: string | null;
  modelAnswerImageUrl?: string | null;
  selectedOptionId?: number | null;
  options?: StudentResultOption[];
}

export interface StudentAttemptResultDto {
  attemptId: number;
  status: string;
  released: boolean;
  aiMarkingStatus?: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | null;
  reviewPending?: boolean;
  overallFeedback?: string | null;
  mark?: number | null;
  totalMarks?: number | null;
  answers?: StudentAnswerResultDto[];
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

/** One change a member of staff made to an attempt's mark. */
export interface MarkChangeDto {
  oldMark?: number | null;
  newMark: number;
  note: string;
  changedBy: string;
  changedAt: string;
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
  aiMarkingStatus?: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | null;
  aiMarkingError?: string | null;
  aiOverallFeedback?: string | null;
  aiFlagged?: boolean;
}
