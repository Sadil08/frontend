import { describe, expect, it } from 'vitest';
import { ConflictError, JobNotWaitingError, PaperLockedError, RateLimitedError, SessionExpiredError, ValidationError, mapApiError } from '../apiErrors';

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

describe('429', () => {
  it('a daily limit says so, in the words of the server, and can still be caught as a rate limit', () => {
    const e = mapApiError(http(429, "You have used today's free AI allowance. Try again tomorrow."));
    expect(e).toBeInstanceOf(RateLimitedError);
    expect(e.message).toBe("You have used today's free AI allowance. Try again tomorrow.");
  });
  it('a short rate limit keeps the plain wait message', () => {
    expect(mapApiError(http(429, 'Too many requests, slow down')).message).toBe('Too many requests. Please wait a moment and try again.');
    expect(mapApiError(http(429)).message).toBe('Too many requests. Please wait a moment and try again.');
  });
});

describe('400 on an uploaded PDF', () => {
  it('says what is wrong with the file, in the words of the server', () => {
    const reason = 'This PDF has 41 pages. The limit is 40 pages: split it into parts.';
    const e = mapApiError(http(400, reason));
    expect(e).toBeInstanceOf(ValidationError);
    expect(e.message).toBe(reason);
  });
  it('any other bad request keeps the plain message', () => {
    expect(mapApiError(http(400, 'x must not be null')).message).toBe('Some details were not accepted. Please check and try again.');
  });
});
