import { beforeEach, describe, expect, it, vi, type Mocked } from 'vitest';
import apiClient from '@/utils/apiClient';
import { ApiError, NotFoundError, RateLimitedError, SessionExpiredError, ValidationError } from '../apiErrors';
import { adminOpsService, buildParams, clampPaging, mapOpsError, OpsBadRequestError, OpsConflictError, OpsForbiddenError, OpsUnavailableError, reasonBody } from '../adminOpsService';

vi.mock('@/utils/apiClient');
const api = apiClient as Mocked<typeof apiClient>;
const fail = (status: number, data?: unknown) => Object.assign(new Error('http'), { response: { status, data } });

beforeEach(() => vi.clearAllMocks());

describe('paging rules mirror the contract', () => {
  it('negative pages become 0, size is clamped to 1..100, default 20', () => {
    expect(clampPaging(-3, 500)).toEqual({ page: 0, size: 100 });
    expect(clampPaging(2, 0)).toEqual({ page: 2, size: 1 });
    expect(clampPaging(undefined, undefined)).toEqual({ page: 0, size: 20 });
    expect(clampPaging(1.9, 10.2)).toEqual({ page: 1, size: 10 });
  });
  it('buildParams drops blanks, trims text and always sends page and size', () => {
    expect(buildParams({ state: 'FAILED', userId: 7, from: '2026-12-01', to: '', kind: undefined })).toEqual({ state: 'FAILED', userId: 7, from: '2026-12-01', page: 0, size: 20 });
    expect(buildParams({ reason: '  MARK_HOLD ', page: 2, size: 50 })).toEqual({ reason: 'MARK_HOLD', page: 2, size: 50 });
  });
  it('rejects malformed dates and user ids before any request', () => {
    expect(() => buildParams({ from: '12/01/2026' })).toThrow(ValidationError);
    expect(() => buildParams({ userId: 0 })).toThrow(ValidationError);
    expect(() => buildParams({ userId: 1.5 })).toThrow(ValidationError);
  });
});

describe('reasonBody', () => {
  it('sends nothing for a blank reason and trims the rest', () => {
    expect(reasonBody(undefined)).toBeUndefined();
    expect(reasonBody('   ')).toBeUndefined();
    expect(reasonBody('  model outage ')).toEqual({ reason: 'model outage' });
  });
  it('refuses more than 200 characters instead of cutting the text', () => {
    expect(reasonBody('x'.repeat(200))).toBeDefined();
    expect(() => reasonBody('x'.repeat(201))).toThrow(ValidationError);
  });
});

describe('endpoints', () => {
  it('lists jobs from /api/admin/ops/jobs with filters, silently', async () => {
    api.get.mockResolvedValue({ data: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } });
    await adminOpsService.listJobs({ state: 'FAILED', kind: 'MARKING' });
    expect(api.get).toHaveBeenCalledWith('/api/admin/ops/jobs', { params: { state: 'FAILED', kind: 'MARKING', page: 0, size: 20 }, silent: true });
  });
  it('escapes the job id in the path', async () => {
    api.get.mockResolvedValue({ data: {} });
    await adminOpsService.getJob('a/b');
    expect(api.get).toHaveBeenCalledWith('/api/admin/ops/jobs/a%2Fb', { silent: true });
  });
  it('retry posts the reason as the body, cancel without a reason posts no body', async () => {
    api.post.mockResolvedValue({ data: { jobId: 'j1', action: 'RETRY', state: 'QUEUED', refunded: false } });
    const r = await adminOpsService.retryJob('j1', 'model outage, retrying');
    expect(api.post).toHaveBeenCalledWith('/api/admin/ops/jobs/j1/retry', { reason: 'model outage, retrying' }, { silent: true });
    expect(r.state).toBe('QUEUED');
    await adminOpsService.cancelJob('j1');
    expect(api.post).toHaveBeenLastCalledWith('/api/admin/ops/jobs/j1/cancel', undefined, { silent: true });
  });
  it('hits queue-health, ai-cost, ledger and reconciliation', async () => {
    api.get.mockResolvedValue({ data: {} });
    await adminOpsService.queueHealth();
    await adminOpsService.aiCost();
    await adminOpsService.ledger({ kind: 'PAPER', reason: 'MARK_HOLD' });
    await adminOpsService.reconciliation(9);
    await adminOpsService.reconciliation();
    const urls = api.get.mock.calls.map((c) => c[0]);
    expect(urls).toEqual(['/api/admin/ops/queue-health', '/api/admin/ops/ai-cost', '/api/admin/ops/credits/ledger', '/api/admin/ops/credits/reconciliation', '/api/admin/ops/credits/reconciliation']);
    expect(api.get.mock.calls[3][1]).toMatchObject({ params: { userId: 9 } });
    expect(api.get.mock.calls[4][1]).toMatchObject({ params: undefined });
  });
});

describe('typed errors (status mapping)', () => {
  it.each([
    [401, SessionExpiredError, 401],
    [403, OpsForbiddenError, 403],
    [404, NotFoundError, 404],
    [429, RateLimitedError, 429],
    [500, OpsUnavailableError, 500],
    [503, OpsUnavailableError, 503],
  ])('maps %i', (status, cls, code) => {
    const e = mapOpsError(fail(status));
    expect(e).toBeInstanceOf(cls);
    expect(e.status).toBe(code);
  });
  it('maps 400 to the server sentence when it is short, a generic validation error otherwise', () => {
    const e = mapOpsError(fail(400, { error: 'Unknown state', code: 400 }));
    expect(e).toBeInstanceOf(OpsBadRequestError);
    expect(e.message).toBe('Unknown state');
    expect(mapOpsError(fail(400, { error: 'x'.repeat(500) }))).not.toBeInstanceOf(OpsBadRequestError);
    expect(mapOpsError(fail(400))).toBeInstanceOf(ValidationError);
  });
  it('409 depends on the action and never leaks a server body', () => {
    const retry = mapOpsError(fail(409, { error: 'internal detail' }), 'retry') as OpsConflictError;
    const cancel = mapOpsError(fail(409), 'cancel') as OpsConflictError;
    expect(retry).toBeInstanceOf(OpsConflictError);
    expect(retry.message).toMatch(/cannot be retried/);
    expect(retry.message).not.toMatch(/internal detail/);
    expect(cancel.message).toMatch(/cannot be cancelled/);
  });
  it('a network failure with no response is "unavailable"', () => {
    expect(mapOpsError(new Error('Network Error'))).toBeInstanceOf(OpsUnavailableError);
  });
  it('rejects service calls with the typed error, not the raw axios error', async () => {
    api.post.mockRejectedValue(fail(409));
    await expect(adminOpsService.retryJob('j1')).rejects.toBeInstanceOf(OpsConflictError);
    api.get.mockRejectedValue(fail(403));
    await expect(adminOpsService.queueHealth()).rejects.toBeInstanceOf(OpsForbiddenError);
    await expect(adminOpsService.queueHealth()).rejects.toBeInstanceOf(ApiError);
  });
  it('does not call the server when the reason is too long', async () => {
    await expect(adminOpsService.cancelJob('j1', 'x'.repeat(201))).rejects.toBeInstanceOf(ValidationError);
    expect(api.post).not.toHaveBeenCalled();
  });
});
