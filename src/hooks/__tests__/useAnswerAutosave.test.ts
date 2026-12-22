// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

vi.mock('@/services/myPaperService', () => ({ myPaperService: { saveAnswer: vi.fn(), getWorkspace: vi.fn() } }));

import { useAnswerAutosave } from '../useAnswerAutosave';
import { myPaperService } from '@/services/myPaperService';
import { ApiError, ConflictError, ValidationError } from '@/services/apiErrors';

const save = myPaperService.saveAnswer as unknown as ReturnType<typeof vi.fn>;
const getWs = myPaperService.getWorkspace as unknown as ReturnType<typeof vi.fn>;
const typed = (text: string) => () => ({ mode: 'TYPED' as const, text });
const ok = (version: number) => ({ questionId: 'q1', mode: 'TYPED', version });

beforeEach(() => {
  vi.useFakeTimers();
  save.mockReset();
  getWs.mockReset();
});
afterEach(() => vi.useRealTimers());

const setup = (extra = {}) => renderHook(() => useAnswerAutosave({ paperId: 'p1', ...extra }));

describe('useAnswerAutosave', () => {
  it('debounces: many edits inside 1.5s produce one save with the last value', async () => {
    save.mockResolvedValue(ok(1));
    const { result } = setup();
    act(() => result.current.schedule('q1', typed('a')));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    act(() => result.current.schedule('q1', typed('ab')));
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(save).not.toHaveBeenCalled();
    expect(result.current.status).toBe('dirty');
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('p1', 'q1', { mode: 'TYPED', text: 'ab', baseVersion: 0 });
    expect(result.current.status).toBe('saved');
  });

  it('uses the version returned by the server as the next baseVersion', async () => {
    save.mockResolvedValueOnce(ok(1)).mockResolvedValueOnce(ok(2));
    const { result } = setup();
    result.current.seedVersion('q1', 4);
    act(() => result.current.schedule('q1', typed('one')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    act(() => result.current.schedule('q1', typed('two')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(save.mock.calls.map((c) => c[2].baseVersion)).toEqual([4, 1]);
  });

  it('a refused save that the page can heal (a stale pad picture) is tried again instead of giving up', async () => {
    save.mockRejectedValueOnce(new ValidationError('Answer file is not available')).mockResolvedValue(ok(1));
    const onRejected = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    const { result } = setup({ onRejected });
    act(() => result.current.schedule('q1', typed('x')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(result.current.status).toBe('failed');
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('saved');
    expect(onRejected).toHaveBeenCalledWith('q1');
  });

  it('flush saves immediately and reports whether everything is saved', async () => {
    save.mockResolvedValue(ok(1));
    const { result } = setup();
    act(() => result.current.schedule('q1', typed('x')));
    let done = false;
    await act(async () => {
      done = await result.current.flush();
    });
    expect(done).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(save).toHaveBeenCalledTimes(1); // the debounce timer was cancelled
  });

  it('saves questions in separate requests and awaits an async provider (pad upload)', async () => {
    save.mockResolvedValue(ok(1));
    const { result } = setup();
    const slow = vi.fn(async () => ({ mode: 'STYLUS' as const, strokesJson: '{}', fileIds: ['f1'] }));
    act(() => {
      result.current.schedule('q1', slow);
      result.current.schedule('q2', typed('b'));
    });
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(save).toHaveBeenNthCalledWith(1, 'p1', 'q1', { mode: 'STYLUS', strokesJson: '{}', fileIds: ['f1'], baseVersion: 0 });
    expect(save).toHaveBeenNthCalledWith(2, 'p1', 'q2', { mode: 'TYPED', text: 'b', baseVersion: 0 });
  });

  it('on 409 keeps the local draft, shows conflict, and does not retry by itself', async () => {
    save.mockRejectedValue(new ConflictError());
    const { result } = setup();
    act(() => result.current.schedule('q1', typed('mine')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(result.current.status).toBe('conflict');
    expect(result.current.conflictQuestionId).toBe('q1');
    expect(result.current.hasPending()).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(60000));
    expect(save).toHaveBeenCalledTimes(1);
    // further edits during a conflict are kept but not sent
    act(() => result.current.schedule('q1', typed('mine 2')));
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('Use mine: refetches the server version and saves the latest local draft with it', async () => {
    save.mockRejectedValueOnce(new ConflictError()).mockResolvedValueOnce(ok(8));
    getWs.mockResolvedValue({ answers: [{ questionId: 'q1', version: 7 }] });
    const { result } = setup();
    act(() => result.current.schedule('q1', typed('mine')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    act(() => result.current.schedule('q1', typed('mine, edited')));
    await act(async () => {
      await result.current.keepMine();
    });
    expect(getWs).toHaveBeenCalledWith('p1');
    expect(save).toHaveBeenLastCalledWith('p1', 'q1', { mode: 'TYPED', text: 'mine, edited', baseVersion: 7 });
    expect(result.current.status).toBe('saved');
    expect(result.current.conflictQuestionId).toBeNull();
    expect(result.current.hasPending()).toBe(false);
  });

  it('Use theirs: drops the draft, clears the conflict and asks the page to reload', async () => {
    save.mockRejectedValue(new ConflictError());
    const onUseTheirs = vi.fn();
    const { result } = setup({ onUseTheirs });
    act(() => result.current.schedule('q1', typed('mine')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    act(() => result.current.takeTheirs());
    expect(onUseTheirs).toHaveBeenCalledWith('q1');
    expect(result.current.conflictQuestionId).toBeNull();
    expect(result.current.hasPending()).toBe(false);
    expect(result.current.status).toBe('idle');
  });

  it('on failure keeps the draft and retries with backoff until it works', async () => {
    save.mockRejectedValueOnce(new ApiError('boom', 500)).mockRejectedValueOnce(new ApiError('boom', 500)).mockResolvedValueOnce(ok(1));
    const { result } = setup({ retryDelaysMs: [1000, 2000] });
    act(() => result.current.schedule('q1', typed('x')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(result.current.status).toBe('failed');
    expect(result.current.hasPending()).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(900));
    expect(save).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(200)); // 1000 after failure
    expect(save).toHaveBeenCalledTimes(2);
    await act(() => vi.advanceTimersByTimeAsync(1700));
    expect(save).toHaveBeenCalledTimes(2);
    await act(() => vi.advanceTimersByTimeAsync(400)); // 2000 after second failure
    expect(save).toHaveBeenCalledTimes(3);
    expect(result.current.status).toBe('saved');
    expect(save.mock.calls.every((c) => c[2].baseVersion === 0 && c[2].text === 'x')).toBe(true);
  });

  it('manual retry works after automatic retries are used up', async () => {
    save.mockRejectedValue(new ApiError('boom', 500));
    const { result } = setup({ retryDelaysMs: [100], maxAutoRetries: 1 });
    act(() => result.current.schedule('q1', typed('x')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    await act(() => vi.advanceTimersByTimeAsync(10000));
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('failed');
    save.mockResolvedValue(ok(1));
    await act(async () => {
      await result.current.retry();
    });
    expect(result.current.status).toBe('saved');
  });

  it('saves pending work when the tab is hidden and when unmounted', async () => {
    save.mockResolvedValue(ok(1));
    const { result, unmount } = setup();
    act(() => result.current.schedule('q1', typed('a')));
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(save).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => result.current.schedule('q2', typed('b')));
    unmount();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith('p1', 'q2', { mode: 'TYPED', text: 'b', baseVersion: 0 });
  });

  it('an edit made while a save is in flight is not lost', async () => {
    let release!: (v: unknown) => void;
    save.mockImplementationOnce(() => new Promise((r) => (release = r))).mockResolvedValueOnce(ok(2));
    const { result } = setup();
    act(() => result.current.schedule('q1', typed('first')));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    act(() => result.current.schedule('q1', typed('second')));
    await act(async () => release(ok(1)));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith('p1', 'q1', { mode: 'TYPED', text: 'second', baseVersion: 1 });
    expect(result.current.hasPending()).toBe(false);
  });
});
