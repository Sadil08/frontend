/** Types for the upload-and-mark product. Shapes follow product/SPEC.md exactly. */

export type UploadKind = 'QUESTION_PAPER' | 'ANSWER_PAGE' | 'MARK_SCHEME' | 'NOTE_IMAGE' | 'COMMUNITY_IMAGE';
export const ALLOWED_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MAX_FILES_PER_PAPER = 40;

export interface UploadSlot {
  fileId: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresInSeconds: number;
}

export interface UploadedFile {
  fileId: string;
  kind: UploadKind;
  contentType: string;
  bytes: number;
  status: 'READY';
}

export type PaperBoard = 'CAMBRIDGE' | 'EDEXCEL' | 'OTHER';
export type MyPaperStatus = 'DRAFT' | 'READING' | 'READY' | 'FAILED' | 'MARKING' | 'MARKED' | (string & {});
export type JobState = 'QUEUED' | 'RUNNING' | 'AWAITING_REVIEW' | 'DONE' | 'FAILED';

export interface CreateMyPaperRequest {
  title: string;
  subject: 'MATHS';
  board: PaperBoard;
  level?: string;
  questionPaperFileIds: string[];
  markSchemeFileIds?: string[];
}

export interface MyPaperFile {
  fileId: string;
  role: 'QUESTION_PAPER' | 'MARK_SCHEME';
  filename?: string;
  contentType?: string;
  bytes?: number;
}

export interface MyPaperSummary {
  id: string;
  title: string;
  subject: string;
  board: PaperBoard;
  status: MyPaperStatus;
  createdAt: string;
  questionCount: number;
  latestJobId?: string | null;
  latestJobState?: JobState | null;
  /** A working copy of a bought bundle paper: marked against the official answers, paid for by the bundle. */
  bundlePaper?: boolean;
}

export interface MyPaperDetail extends MyPaperSummary {
  files: MyPaperFile[];
}

export interface PaperQuestion {
  id?: string;
  number: string;
  partLabel: string;
  label?: string;
  text: string;
  maxMarks: number;
  hasDiagram?: boolean;
  orderIndex?: number;
  /** A bundle paper: the picture of the question, when it has one. */
  imageUrl?: string | null;
  /** The shared introduction of the question (shown once above the figure and the part). */
  stem?: string | null;
  /** This part alone; `text` also holds the stem and a description of the figure, for marking. */
  partText?: string | null;
  /** A figure is printed for this question. */
  showsFigure?: boolean | null;
  /** The student must sketch or draw the answer. */
  answerIsDrawing?: boolean | null;
}

export interface Job {
  id: string;
  kind: 'PAPER_READ' | 'MARKING';
  state: JobState;
  step?: string | null;
  stepIndex?: number | null;
  totalSteps?: number;
  error?: string | null;
  errorCode?: string | null;
  paperId: string;
  createdAt: string;
  updatedAt: string;
}

export type MistakeTag = 'CARELESS' | 'CONCEPT' | 'METHOD' | 'TIME';

export interface CreateMistakeRequest {
  jobId: string;
  questionId: string;
  tag: MistakeTag;
  note?: string;
}

export interface Mistake {
  id: string;
  jobId: string;
  questionId: string;
  label: string;
  questionText: string;
  awarded: number;
  max: number;
  topic: string;
  subject: string;
  board: string;
  tag: MistakeTag;
  note?: string | null;
  createdAt: string;
  /** Absent on older servers. */
  paperId?: number | null;
  /** Absent on older servers. */
  paperName?: string | null;
}

export interface MistakeTopic {
  subject: string;
  topic: string;
  count: number;
}

export interface Credits {
  expiring?: { credits: number; expiresAt: string }[];
  paperCredits: number;
  videoCredits: number;
  aiCredits?: number;
  /** The part of aiCredits that is the free trial, and when it lapses. */
  trialCredits?: number;
  trialEndsAt?: string | null;
}

export type AnswerMode = 'TYPED' | 'STYLUS' | 'PHOTO';
export type SchemeSource = 'AI' | 'UPLOADED' | 'OFFICIAL';

export interface Answer {
  questionId: string;
  mode: AnswerMode;
  text?: string | null;
  strokesJson?: string | null;
  fileIds?: string[] | null;
  version: number;
  updatedAt?: string;
}

export interface SaveAnswerRequest {
  mode: AnswerMode;
  text?: string;
  strokesJson?: string;
  fileIds?: string[];
  baseVersion: number;
}

export interface Workspace {
  paper: MyPaperDetail;
  questions: PaperQuestion[];
  answers: Answer[];
  /** signed, short-lived read URLs keyed by fileId (relative in local storage mode) */
  fileUrls: Record<string, string>;
}

// ---- Review and result (SPEC: GET/PUT /jobs/{id}/review, GET /jobs/{id}/result) ----
export interface ReviewDoubt {
  id: string;
  /** the snippet we were unsure about, as it appears in the transcript */
  text: string;
  /** plain-language question, e.g. "Is this x² or x³?" */
  prompt: string;
  options: string[];
  /** optional character offsets of the snippet in the transcript, when the backend provides them */
  start?: number;
  end?: number;
}

export interface ReviewItem {
  questionId: string;
  label: string;
  imageFileId?: string | null;
  /** first page only; prefer imageUrls */
  imageUrl?: string | null;
  /** every page of the answer, in order */
  imageUrls?: string[] | null;
  transcript: string;
  confidence?: number;
  doubts: ReviewDoubt[];
}

export interface JobReview {
  items: ReviewItem[];
  /** Not confirmed by then, `ifNotConfirmed` is lost. */
  deadline?: string;
  ifNotConfirmed?: 'PAPER_CREDIT' | 'AI_CREDITS' | 'BUNDLE_ATTEMPT' | 'NOTHING';
  aiCredits?: number;
}

export interface ReviewSubmitItem {
  questionId: string;
  transcript: string;
  resolvedDoubtIds: string[];
}

/**
 * Where one reason (an index into `reasons`) is shown in the student's work: `line` is the line of the confirmed
 * answer; `image` and `box` ([yMin, xMin, yMax, xMax] on a 0 to 1000 scale) only when the line could be located.
 */
export interface Placement {
  reason: number;
  line: number;
  image?: number;
  box?: [number, number, number, number];
}

/** One lost mark explained: `reason` indexes `reasons`; `wrong` is what the work did, `fix` the correct step. */
export interface LessonStep {
  reason: number;
  wrong: string;
  fix: string;
}

export interface Lesson {
  steps: LessonStep[];
  remember?: string;
}

export interface QuestionResult {
  questionId: string;
  label: string;
  awarded: number;
  max: number;
  reasons: string[];
  schemeLines: string[];
  placements?: Placement[];
  lesson?: Lesson;
  feedback?: string | null;
  confidence?: number;
  flags: string[];
}

export interface PracticeTopic {
  topic: string;
  subject?: string;
  reason?: string;
}

export interface CoachDiagram {
  questionId: string;
  type: string;
  spec: unknown;
}

export interface JobResult {
  jobId: string;
  paperId: string;
  schemeSource: SchemeSource;
  totalAwarded: number;
  totalAvailable: number;
  percent: number;
  perQuestion: QuestionResult[];
  coach: { summary?: string; practiceTopics: PracticeTopic[]; diagrams: CoachDiagram[] };
}
