import { describe, expect, it } from 'vitest';
import { ConflictError, JobNotWaitingError, PaperLockedError, SessionExpiredError, mapApiError } from '../apiErrors';

const http = (status: number, error?: string) => ({ response: { status, data: error ? { error, code: status } : {} } });

describe('M7 409 variants', () => {
  it('a stale version is an edit conflict', () => {
    expect(mapApiError(http(409, 'This answer was changed somewhere else'))).toBeInstanceOf(ConflictError);
  });
  it('a paper that is no longer READY is a locked paper, not an edit conflict', () => {
    const e = mapApiError(http(409, 'Answers can no longer be changed for this paper'));
    expect(e).toBeInstanceOf(PaperLockedError);
    expect(e).not.toBeInstanceOf(ConflictError);
    expect(mapApiError(http(409, 'This paper is already being marked or has been marked'))).toBeInstanceOf(PaperLockedError);
    expect(mapApiError(http(409, 'Questions can only be edited before marking starts'))).toBeInstanceOf(PaperLockedError);
  });
  it('a job that moved on is its own error', () => {
    expect(mapApiError(http(409, 'Job is not waiting for review'))).toBeInstanceOf(JobNotWaitingError);
  });
  it('a bare 409 without a body stays a conflict, and raw backend text is never shown', () => {
    const e = mapApiError(http(409));
    expect(e).toBeInstanceOf(ConflictError);
    expect(mapApiError(http(409, 'SQL exploded at line 3')).message).not.toMatch(/SQL/);
  });
  it('401 is a session error callers can recognise', () => {
    expect(mapApiError(http(401))).toBeInstanceOf(SessionExpiredError);
  });
});
