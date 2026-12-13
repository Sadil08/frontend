import { beforeEach, describe, expect, it, vi, type Mocked } from 'vitest';
import apiClient from '@/utils/apiClient';
import { uploadService, validateFile } from '../uploadService';
import { myPaperService } from '../myPaperService';
import { jobService } from '../jobService';
import { mistakeService } from '../mistakeService';
import { creditService } from '../creditService';
import { ConflictError, NoCreditError, NotFoundError, ValidationError, RateLimitedError, ApiError } from '../apiErrors';
import type { Job } from '@/types/marking';

vi.mock('@/utils/apiClient');
const api = apiClient as Mocked<typeof apiClient>;
const fail = (status: number) => Promise.reject({ response: { status } });
const png = (size = 100, name = 'q.png', type = 'image/png') => new File([new Uint8Array(size)], name, { type });

beforeEach(() => vi.resetAllMocks());

describe('creditService', () => {
  it('gets balances', async () => {
    api.get.mockResolvedValue({ data: { paperCredits: 1, videoCredits: 0 } });
    expect(await creditService.getCredits()).toEqual({ paperCredits: 1, videoCredits: 0 });
    expect(api.get).toHaveBeenCalledWith('/api/credits');
  });
});

describe('myPaperService', () => {
  it('creates, lists, gets and deletes', async () => {
    api.post.mockResolvedValue({ data: { id: 'p1', status: 'DRAFT' } });
    const body = { title: 'T', subject: 'MATHS' as const, board: 'EDEXCEL' as const, questionPaperFileIds: ['f1'] };
    expect(await myPaperService.create(body)).toEqual({ id: 'p1', status: 'DRAFT' });
    expect(api.post).toHaveBeenCalledWith('/api/my-papers', body);
    api.get.mockResolvedValue({ data: [] });
    expect(await myPaperService.list()).toEqual([]);
    expect(api.get).toHaveBeenCalledWith('/api/my-papers');
    api.delete.mockResolvedValue({ data: undefined });
    await myPaperService.remove('p1');
    expect(api.delete).toHaveBeenCalledWith('/api/my-papers/p1');
  });
  it('reads questions and saves the corrected list', async () => {
    api.post.mockResolvedValue({ data: { jobId: 'j1' } });
    expect(await myPaperService.readQuestions('p1')).toEqual({ jobId: 'j1' });
    expect(api.post).toHaveBeenCalledWith('/api/my-papers/p1/read-questions');
    const qs = [{ number: '1', partLabel: '', text: 'x', maxMarks: 3 }];
    api.put.mockResolvedValue({ data: qs });
    await myPaperService.saveQuestions('p1', qs);
    expect(api.put).toHaveBeenCalledWith('/api/my-papers/p1/questions', qs);
  });
  it('maps 404 to NotFoundError (also what a non-owner sees)', async () => {
    api.get.mockImplementation(() => fail(404));
    await expect(myPaperService.get('x')).rejects.toBeInstanceOf(NotFoundError);
  });
  it('maps 409 to ConflictError when saving questions', async () => {
    api.put.mockImplementation(() => fail(409));
    await expect(myPaperService.saveQuestions('p', [])).rejects.toBeInstanceOf(ConflictError);
  });
  it('maps 429 and unknown failures', async () => {
    api.post.mockImplementation(() => fail(429));
    await expect(myPaperService.readQuestions('p')).rejects.toBeInstanceOf(RateLimitedError);
    api.post.mockImplementation(() => Promise.reject(new Error('network')));
    await expect(myPaperService.readQuestions('p')).rejects.toBeInstanceOf(ApiError);
  });
});

describe('jobService', () => {
  const job = (state: Job['state']): Job => ({
    id: 'j1', kind: 'PAPER_READ', state, paperId: 'p1', createdAt: '', updatedAt: '',
  });
  it('polls until DONE and reports each update', async () => {
    api.get
      .mockResolvedValueOnce({ data: job('QUEUED') })
      .mockResolvedValueOnce({ data: job('RUNNING') })
      .mockResolvedValueOnce({ data: job('DONE') });
    const seen: string[] = [];
    const sleep = vi.fn(async () => {});
    const final = await jobService.poll('j1', { onUpdate: (j) => seen.push(j.state), sleep });
    expect(final.state).toBe('DONE');
    expect(seen).toEqual(['QUEUED', 'RUNNING', 'DONE']);
    expect(sleep).toHaveBeenCalledTimes(2);
  });
  it('stops on FAILED', async () => {
    api.get.mockResolvedValue({ data: { ...job('FAILED'), error: 'bad' } });
    expect((await jobService.poll('j1', { sleep: async () => {} })).state).toBe('FAILED');
  });
  it('times out and can be aborted', async () => {
    api.get.mockResolvedValue({ data: job('RUNNING') });
    await expect(jobService.poll('j1', { maxAttempts: 2, sleep: async () => {} })).rejects.toThrow(/longer/);
    const ac = new AbortController();
    ac.abort();
    await expect(jobService.poll('j1', { signal: ac.signal })).rejects.toThrow();
  });
  it('keeps polling through a dropped connection, but not through a 403', async () => {
    api.get
      .mockImplementationOnce(() => Promise.reject(new Error('Network Error')))
      .mockResolvedValueOnce({ data: job('DONE') });
    const sleep = vi.fn(async () => {});
    expect((await jobService.poll('j1', { sleep })).state).toBe('DONE');
    expect(sleep).toHaveBeenCalledTimes(1);
    api.get.mockReset();
    api.get.mockImplementation(() => fail(403));
    await expect(jobService.poll('j1', { sleep })).rejects.toBeInstanceOf(ApiError);
  });
  it('gives up after repeated network failures', async () => {
    api.get.mockImplementation(() => Promise.reject(new Error('Network Error')));
    await expect(jobService.poll('j1', { sleep: async () => {} })).rejects.toBeInstanceOf(ApiError);
    expect(api.get.mock.calls.length).toBeGreaterThan(2);
  });
  it('maps 404 for another user\'s job', async () => {
    api.get.mockImplementation(() => fail(404));
    await expect(jobService.get('x')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('mistakeService', () => {
  it('lists with filters, topics, creates and deletes', async () => {
    api.get.mockResolvedValue({ data: [] });
    await mistakeService.list({ subject: 'MATHS', topic: 'Moments' });
    expect(api.get).toHaveBeenCalledWith('/api/mistakes', { params: { subject: 'MATHS', topic: 'Moments' } });
    await mistakeService.topics();
    expect(api.get).toHaveBeenCalledWith('/api/mistakes/topics');
    api.post.mockResolvedValue({ data: {} });
    await mistakeService.create({ jobId: 'j', questionId: 'q', tag: 'CARELESS' });
    expect(api.post).toHaveBeenCalledWith('/api/mistakes', { jobId: 'j', questionId: 'q', tag: 'CARELESS' });
    api.delete.mockResolvedValue({ data: undefined });
    await mistakeService.remove('m1');
    expect(api.delete).toHaveBeenCalledWith('/api/mistakes/m1');
  });
});

describe('uploadService', () => {
  const slot = (url: string, headers: Record<string, string> = {}) => ({
    data: { fileId: 'f1', uploadUrl: url, method: 'PUT', headers, expiresInSeconds: 600 },
  });
  const ready = { data: { fileId: 'f1', kind: 'QUESTION_PAPER', contentType: 'image/png', bytes: 100, status: 'READY' } };
  const noShrink = async (f: File) => f;

  it('runs slot -> PUT (presigned, returned headers only) -> complete with progress', async () => {
    api.post.mockResolvedValueOnce(slot('https://bucket.example/obj?sig=1', { 'x-amz-meta': 'a' })).mockResolvedValueOnce(ready);
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
    const stages: string[] = [];
    const out = await uploadService.upload(png(), 'QUESTION_PAPER', {
      fetchImpl, shrink: noShrink, onProgress: (p) => stages.push(`${p.stage}:${p.percent}`),
    });
    expect(out.status).toBe('READY');
    expect(api.post).toHaveBeenNthCalledWith(1, '/api/uploads', {
      kind: 'QUESTION_PAPER', filename: 'q.png', contentType: 'image/png', bytes: 100,
    }, { silent: true });
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://bucket.example/obj?sig=1');
    expect(init.method).toBe('PUT');
    expect(init.headers).toEqual({ 'x-amz-meta': 'a' });
    expect(api.post).toHaveBeenNthCalledWith(2, '/api/uploads/f1/complete');
    expect(stages[0]).toBe('preparing:0');
    expect(stages.at(-1)).toBe('done:100');
  });

  it('local mode: relative uploadUrl goes to our API with content type', async () => {
    api.post.mockResolvedValueOnce(slot('/api/uploads/f1/content')).mockResolvedValueOnce(ready);
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
    await uploadService.upload(png(), 'QUESTION_PAPER', { fetchImpl, shrink: noShrink });
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url.endsWith('/api/uploads/f1/content')).toBe(true);
    expect(url.startsWith('http')).toBe(true);
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('image/png');
  });

  it('sends the shrunk file, not the original', async () => {
    api.post.mockResolvedValueOnce(slot('/api/uploads/f1/content')).mockResolvedValueOnce(ready);
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
    await uploadService.upload(png(5000), 'QUESTION_PAPER', { fetchImpl, shrink: async () => png(900) });
    expect(api.post).toHaveBeenNthCalledWith(1, '/api/uploads', expect.objectContaining({ bytes: 900 }), { silent: true });
  });

  it('rejects bad type and oversize before any request', async () => {
    await expect(uploadService.upload(png(10, 'a.gif', 'image/gif'), 'QUESTION_PAPER')).rejects.toBeInstanceOf(ValidationError);
    expect(() => validateFile({ name: 'big.pdf', type: 'application/pdf', size: 16 * 1024 * 1024 })).toThrow(ValidationError);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('maps a failed PUT, a 400 slot and a failed complete', async () => {
    api.post.mockResolvedValueOnce(slot('https://b/x'));
    const bad = vi.fn(async () => ({ ok: false, status: 403 })) as unknown as typeof fetch;
    await expect(uploadService.upload(png(), 'QUESTION_PAPER', { fetchImpl: bad, shrink: noShrink })).rejects.toBeInstanceOf(ApiError);
    expect(api.post).toHaveBeenCalledTimes(1); // never completed

    api.post.mockReset();
    api.post.mockImplementationOnce(() => fail(400));
    await expect(uploadService.upload(png(), 'QUESTION_PAPER', { shrink: noShrink })).rejects.toBeInstanceOf(ValidationError);

    api.post.mockReset();
    api.post.mockResolvedValueOnce(slot('https://b/x')).mockImplementationOnce(() => fail(400));
    const ok = vi.fn(async () => ({ ok: true, status: 200 })) as unknown as typeof fetch;
    await expect(uploadService.upload(png(), 'QUESTION_PAPER', { fetchImpl: ok, shrink: noShrink })).rejects.toBeInstanceOf(ValidationError);
  });

  it('network failure on PUT becomes a friendly ApiError', async () => {
    api.post.mockResolvedValueOnce(slot('https://b/x'));
    const boom = vi.fn(async () => { throw new TypeError('network'); }) as unknown as typeof fetch;
    await expect(uploadService.upload(png(), 'QUESTION_PAPER', { fetchImpl: boom, shrink: noShrink })).rejects.toThrow(/Upload failed/);
  });

  it('maps 404 on url lookup (not the owner)', async () => {
    api.get.mockImplementation(() => fail(404));
    await expect(uploadService.getUrl('f')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('error mapping for credit-spending calls', () => {
  it('maps 402 to NoCreditError', async () => {
    api.post.mockImplementation(() => fail(402));
    await expect(myPaperService.readQuestions('p')).rejects.toBeInstanceOf(NoCreditError);
  });
});

describe('jobService.poll back-off and review/result endpoints', () => {
  it('grows the wait by the back-off factor up to the cap', async () => {
    const { jobService: js } = await import('../jobService');
    const waits: number[] = [];
    let n = 0;
    const spy = vi.spyOn(js, 'get').mockImplementation(async () => ({ id: 'j', state: ++n < 5 ? 'RUNNING' : 'DONE' }) as never);
    await js.poll('j', { intervalMs: 1000, backoff: 2, maxIntervalMs: 3000, sleep: async (ms) => void waits.push(ms) });
    expect(waits).toEqual([1000, 2000, 3000, 3000]);
    spy.mockRestore();
  });
});
