import type { AdminQuestionDto, QuestionCreateDto } from '@/types/admin';

export type Field = 'question' | 'modelAnswer';

export interface Draft {
  text: string;
  type: 'MCQ' | 'ESSAY' | '';
  marks: string;
  lessonId: string;
  options: { id?: number; text: string; isCorrect: boolean }[];
  imageUrl?: string;
  modelAnswerImageUrl?: string;
  requiresImageDisplay: boolean;
  hideQuestionText: boolean;
  allowImageAnswer: boolean;
  answerTypeHint: 'short' | 'essay' | 'diagram';
  correctAnswerText: string;
}

export const draftOf = (q: AdminQuestionDto | null): Draft => ({
  text: q?.text ?? '',
  type: q?.type ?? '',
  marks: String(q?.marks ?? 1),
  lessonId: q?.lessonId ? String(q.lessonId) : '',
  options: q?.options?.map((o) => ({ id: o.id, text: o.text, isCorrect: !!o.isCorrect })) ?? [],
  imageUrl: q?.imageUrl,
  modelAnswerImageUrl: q?.modelAnswerImageUrl,
  requiresImageDisplay: !!q?.requiresImageDisplay,
  hideQuestionText: !!q?.hideQuestionText,
  allowImageAnswer: q?.allowImageAnswer ?? true,
  answerTypeHint: q?.answerTypeHint ?? 'essay',
  correctAnswerText: q?.correctAnswerText ?? '',
});

/** What is sent to the server. For multiple choice the correct answer is the text of the option marked correct. */
export function toDto(d: Draft): QuestionCreateDto {
  const mcq = d.type === 'MCQ';
  const options = mcq ? d.options.map((o) => ({ id: o.id, text: o.text, isCorrect: !!o.isCorrect })) : [];
  return {
    text: d.text,
    type: d.type as 'MCQ' | 'ESSAY',
    correctAnswerText: (mcq ? options.find((o) => o.isCorrect)?.text : undefined) ?? d.correctAnswerText,
    marks: Number(d.marks),
    lessonId: d.lessonId ? Number(d.lessonId) : null,
    options,
    imageUrl: d.imageUrl,
    requiresImageDisplay: d.requiresImageDisplay,
    hideQuestionText: d.hideQuestionText,
    allowImageAnswer: d.allowImageAnswer,
    answerTypeHint: d.answerTypeHint,
    modelAnswerImageUrl: d.modelAnswerImageUrl,
  };
}

/** Every editable field of a saved question, for an update that changes only some of them. */
export const keep = (q: AdminQuestionDto): QuestionCreateDto => ({
  text: q.text,
  type: q.type,
  correctAnswerText: q.correctAnswerText,
  marks: q.marks,
  lessonId: q.lessonId ?? null,
  options: q.options ?? [],
  imageUrl: q.imageUrl,
  requiresImageDisplay: q.requiresImageDisplay,
  hideQuestionText: q.hideQuestionText,
  allowImageAnswer: q.allowImageAnswer,
  answerTypeHint: q.answerTypeHint,
  modelAnswerImageUrl: q.modelAnswerImageUrl,
});
