import apiClient from '@/utils/apiClient';
import { request } from './apiErrors';
import { notifyCreditsChanged } from '@/components/credits/events';

export interface Mistake {
  part: number | null;
  quote: string;
  why: string;
}

export interface ChatMessage {
  id: string;
  question: string;
  answer: string;
  mistakes: Mistake[];
  followUp: string;
  creditsCharged: number;
}

/** About what it will cost, what must be free to ask, what the student has, and what would be read. */
export interface ChatEstimate {
  credits: number;
  holdCredits: number;
  balance: number;
  parts: number;
  pictures: number;
}

export interface Ask {
  question: string;
  /** Left out: the whole note. */
  blockIds?: string[];
  /** The maximum that was on screen: nothing dearer is started. */
  maxCredits?: number;
  /** A check made while the student types, which costs less than a question. */
  typing?: boolean;
}

/** The panel is on unless a build says NEXT_PUBLIC_NOTE_CHAT=0. It hides itself where the backend has the chat switched off. */
export const noteChatOn = () => process.env.NEXT_PUBLIC_NOTE_CHAT !== '0';

export const noteChatService = {
  list: (noteId: string) => request<{ messages: ChatMessage[]; balance: number }>(() => apiClient.get(`/api/notes/${noteId}/chat`, { silent: true })),
  estimate: (noteId: string, body: Ask) => request<ChatEstimate>(() => apiClient.post(`/api/notes/${noteId}/chat/estimate`, body, { silent: true })),
  ask: (noteId: string, body: Ask) =>
    request<{ message: ChatMessage; balance: number }>(() => apiClient.post(`/api/notes/${noteId}/chat`, body, { silent: true, timeout: 180_000 })).finally(notifyCreditsChanged),
  /** "Report this answer": an admin reads a copy. Reporting twice changes nothing. */
  report: async (noteId: string, messageId: string, reason: string): Promise<void> => {
    await request(() => apiClient.post(`/api/notes/${noteId}/chat/${messageId}/report`, { reason }, { silent: true }));
  },
};
