/**
 * Typed errors for the new endpoints, so screens can branch on kind instead of status numbers.
 * 402 = no credit, 409 = conflict (already marking, stale version), 404 = not found OR not yours.
 */
export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = new.target.name;
  }
}
export class NoCreditError extends ApiError {
  constructor() {
    super('You have no paper credits left.', 402);
  }
}
export class ConflictError extends ApiError {
  constructor(message = 'This changed somewhere else. Refresh and try again.') {
    super(message, 409);
  }
}
/** 409 because the paper is no longer READY (marking started or finished): answers and questions are read-only now. */
export class PaperLockedError extends ApiError {
  constructor(message = 'This paper has already been sent for marking, so it can no longer be changed.') {
    super(message, 409);
  }
}
/** 409 because the marking job moved on (it is no longer waiting for the student's review). */
export class JobNotWaitingError extends ApiError {
  constructor(message = 'This step was already finished.') {
    super(message, 409);
  }
}
/** 401: the session ended. Distinct so screens with unsaved work can keep it and ask the student to sign in again. */
export class SessionExpiredError extends ApiError {
  constructor() {
    super('Your session has ended. Sign in again to keep saving.', 401);
  }
}
export class NotFoundError extends ApiError {
  constructor() {
    super('We could not find that.', 404);
  }
}
export class ValidationError extends ApiError {
  constructor(message = 'Some details were not accepted. Please check and try again.') {
    super(message, 400);
  }
}
export class RateLimitedError extends ApiError {
  constructor(message = 'Too many requests. Please wait a moment and try again.') {
    super(message, 429);
  }
}

/** A daily limit is worth repeating to the student ("try again tomorrow"); "wait a moment" would be wrong for it. */
export function dailyLimitReason(reason: unknown): string | undefined {
  return typeof reason === 'string' && /tomorrow/i.test(reason) ? reason : undefined;
}

/** Why a PDF was refused (too many pages, locked) is something the user can fix, so it is repeated to them. */
export function fileProblemReason(reason: unknown): string | undefined {
  return typeof reason === 'string' && reason.startsWith('This PDF ') ? reason : undefined;
}

/** A refused password or a sign-in delay: the server's words say what to do next, so they are repeated. */
export function signInReason(error: unknown): string | undefined {
  const data = (error as { response?: { data?: { error?: unknown } } })?.response?.data;
  const reason = data?.error;
  return typeof reason === 'string' && /^(Choose a |Too many tries for this account)/.test(reason) ? reason : undefined;
}

/**
 * Backend 409s all look alike (`{error: reason, code: 409}`), so the reason text tells the variants apart:
 * "no longer be changed" / "already being marked" / "before marking starts" = the paper is locked,
 * "not waiting for review" = the job moved on, anything else (stale version) = an edit conflict.
 */
export function classifyConflict(reason: string | undefined | null): ApiError {
  const r = reason ?? '';
  if (/no longer be changed|already being marked|before marking starts|has been marked/i.test(r)) return new PaperLockedError();
  if (/not waiting for review/i.test(r)) return new JobNotWaitingError();
  if (/price has changed/i.test(r)) return new ConflictError(r); // says the new maximum, so it is repeated
  if (/read the questions/i.test(r)) return new ConflictError('Read the questions of this paper first.');
  return new ConflictError();
}

/** Turn whatever the HTTP layer threw (axios error or fetch status) into one of the typed errors. */
export function mapApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const res = (error as { response?: { status?: number; data?: { error?: unknown } } })?.response;
  const status = res?.status;
  switch (status) {
    case 401:
      return new SessionExpiredError();
    case 400:
      return new ValidationError(fileProblemReason(res?.data?.error));
    case 402:
      return new NoCreditError();
    case 404:
      return new NotFoundError();
    case 409:
      return classifyConflict(typeof res?.data?.error === 'string' ? res.data.error : undefined);
    case 429:
      return new RateLimitedError(dailyLimitReason(res?.data?.error));
    default:
      return new ApiError('Something went wrong. Please try again.', status);
  }
}

export function mapStatus(status: number): ApiError {
  return mapApiError({ response: { status } });
}

/** Run an API call; resolve with response.data, reject with a typed error. */
export async function request<T>(call: () => Promise<{ data: T }>): Promise<T> {
  try {
    return (await call()).data;
  } catch (e) {
    throw mapApiError(e);
  }
}
