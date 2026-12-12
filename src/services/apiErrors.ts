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
  constructor() {
    super('Too many requests. Please wait a moment and try again.', 429);
  }
}

/** Turn whatever the HTTP layer threw (axios error or fetch status) into one of the typed errors. */
export function mapApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const status = (error as { response?: { status?: number } })?.response?.status;
  switch (status) {
    case 400:
      return new ValidationError();
    case 402:
      return new NoCreditError();
    case 404:
      return new NotFoundError();
    case 409:
      return new ConflictError();
    case 429:
      return new RateLimitedError();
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
