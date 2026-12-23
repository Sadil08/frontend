// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('@/utils/apiClient', () => ({ default: { get: (...a: unknown[]) => get(...a) } }));

import CaptchaBox from '@/components/CaptchaBox';
import { captcha, useCaptchaReady } from '../captcha';

function Gate() {
  return <p>{useCaptchaReady() ? 'ready' : 'waiting'}</p>;
}

beforeEach(() => {
  captcha.clear();
  vi.resetModules();
});
afterEach(() => {
  cleanup();
  delete (window as { turnstile?: unknown }).turnstile;
});

describe('captcha store', () => {
  it('knows which requests the server guards', () => {
    expect(captcha.isGuarded('/api/auth/login', 'post')).toBe(true);
    expect(captcha.isGuarded('/api/reviews?x=1', 'POST')).toBe(true);
    expect(captcha.isGuarded('/api/reviews', 'get')).toBe(false);
    expect(captcha.isGuarded('/api/notes', 'post')).toBe(false);
  });

  it('is ready when not required, waits when required, and needs a new token after one is spent', () => {
    render(<Gate />);
    expect(screen.getByText('ready')).toBeTruthy();
    act(() => captcha.setRequired(true));
    expect(screen.getByText('waiting')).toBeTruthy();
    act(() => captcha.setToken('abc'));
    expect(screen.getByText('ready')).toBeTruthy();
    const reset = vi.fn();
    captcha.registerReset(reset);
    act(() => captcha.spent());
    expect(screen.getByText('waiting')).toBeTruthy();
    expect(reset).toHaveBeenCalled();
  });
});

describe('the captcha box', () => {
  it('shows nothing and asks for nothing when the server has it off', async () => {
    get.mockResolvedValue({ data: { enabled: false, siteKey: '' } });
    render(<><CaptchaBox /><Gate /></>);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.getByText('ready')).toBeTruthy();
  });
});

describe('waiting for a fresh token', () => {
  it('resolves when the widget makes one, and false when it never does', async () => {
    captcha.clear();
    expect(await captcha.fresh(10)).toBe(true); // captcha off
    captcha.setRequired(true);
    const p = captcha.fresh(1000);
    captcha.setToken('new');
    expect(await p).toBe(true);
    captcha.spent();
    expect(await captcha.fresh(10)).toBe(false);
    captcha.clear();
  });
});
