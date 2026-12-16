import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';

export interface AnswerScriptResult {
  filled: number;
  alreadyAnswered: string[];
  notFound: string[];
  creditsCharged: number;
}

export const answerScriptService = {
  /** The pages (uploaded as ANSWER_PAGE, in order) are separated into per-question typed answers. */
  split: (paperId: string, fileIds: string[], maxCredits?: number) =>
    request<AnswerScriptResult>(() => apiClient.post(`/api/my-papers/${paperId}/answer-script`, { fileIds, maxCredits })),
  /** The most reading these pages can cost in AI credits; 0 while the free paper covers it. */
  price: (paperId: string, fileIds: string[]) =>
    request<{ maxCredits: number }>(() => apiClient.post(`/api/my-papers/${paperId}/answer-script/price`, { fileIds })),
};

/** A short plain-language summary of what reading the script did. Pure for tests. */
export function scriptSummary(r: AnswerScriptResult): string {
  const parts = [`We filled in ${r.filled} ${r.filled === 1 ? 'answer' : 'answers'}.`];
  if (r.alreadyAnswered.length) parts.push(`We left ${r.alreadyAnswered.join(', ')} alone because you had already answered ${r.alreadyAnswered.length === 1 ? 'it' : 'them'}.`);
  if (r.notFound.length) parts.push(`We found no answer for ${r.notFound.join(', ')}.`);
  if (r.creditsCharged > 0) parts.push(`This used ${r.creditsCharged.toFixed(1)} AI credits.`);
  return parts.join(' ');
}
