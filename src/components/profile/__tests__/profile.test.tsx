// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const replace = vi.fn();
let pathname = '/start';
let search = 'token=abcdefghijklmnopqrstuvwx';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, push: vi.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock('@/services/profileService', async (orig) => {
  const real = await orig<typeof import('@/services/profileService')>();
  return { ...real, profileService: { get: vi.fn(), save: vi.fn(), askParent: vi.fn(), suggestion: vi.fn(), consentInfo: vi.fn(), answer: vi.fn() } };
});

import { ApiError } from '@/services/apiErrors';
import { profileService, type Profile } from '@/services/profileService';
import ParentConsent from '../ParentConsent';
import ProfileForm from '../ProfileForm';
import ProfileGate from '../ProfileGate';

const svc = vi.mocked(profileService);
const BASE: Profile = { country: null, birthYear: null, birthMonth: null, consentAge: 16, needsConsent: false, consentStatus: 'NONE', parentEmailHint: null, mustAct: true, reason: 'PROFILE_NEEDED', birthLocked: false };

beforeEach(() => {
  replace.mockReset();
  Object.values(svc).forEach((f) => f.mockReset());
  pathname = '/start';
  search = 'token=abcdefghijklmnopqrstuvwx';
  svc.suggestion.mockResolvedValue(null);
});
afterEach(cleanup);

describe('profile gate', () => {
  it('sends a student who must act to /welcome, and leaves everyone else alone', async () => {
    svc.get.mockResolvedValue(BASE);
    render(<ProfileGate />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/welcome'));
    cleanup();
    replace.mockReset();
    svc.get.mockResolvedValue({ ...BASE, mustAct: false, reason: null });
    render(<ProfileGate />);
    await waitFor(() => expect(svc.get).toHaveBeenCalledTimes(2));
    expect(replace).not.toHaveBeenCalled();
  });

  it('does not loop on /welcome and ignores a failed load', async () => {
    pathname = '/welcome';
    svc.get.mockResolvedValue(BASE);
    render(<ProfileGate />);
    await new Promise((r) => setTimeout(r, 10));
    expect(svc.get).not.toHaveBeenCalled();
    pathname = '/parent-consent';
    render(<ProfileGate />);
    await new Promise((r) => setTimeout(r, 10));
    expect(svc.get).not.toHaveBeenCalled();
    pathname = '/start';
    svc.get.mockRejectedValue(new Error('x'));
    render(<ProfileGate />);
    await new Promise((r) => setTimeout(r, 10));
    expect(replace).not.toHaveBeenCalled();
  });
});

describe('profile form', () => {
  it('a saved birth date can no longer be changed, but the country can still be saved', async () => {
    svc.get.mockResolvedValue({ ...BASE, country: 'GB', birthYear: 2010, birthMonth: 3, birthLocked: true, mustAct: false, reason: null });
    render(<ProfileForm />);
    const month = (await screen.findByLabelText(/month/i)) as HTMLSelectElement;
    expect(month.disabled).toBe(true);
    expect((screen.getByLabelText(/year/i) as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText(/country/i) as HTMLSelectElement).disabled).toBe(false);
    expect(screen.getByText(/can't be changed here/i)).toBeTruthy();
  });

  it('warns before the first save, and explains a refused country change', async () => {
    svc.get.mockResolvedValue(BASE);
    render(<ProfileForm />);
    expect(await screen.findByText(/check it before you save/i)).toBeTruthy();
    cleanup();
    svc.get.mockResolvedValue({ ...BASE, country: 'BR', birthYear: 2010, birthMonth: 3, birthLocked: true });
    svc.save.mockRejectedValue(new ApiError('Something went wrong.', 403));
    render(<ProfileForm />);
    fireEvent.change(await screen.findByLabelText(/country/i), { target: { value: 'GB' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(await screen.findByText(/that country can't be chosen/i)).toBeTruthy();
  });

  it('pre-fills the suggested country, needs all three answers, then saves', async () => {
    svc.get.mockResolvedValue(BASE);
    svc.suggestion.mockResolvedValue('GB');
    svc.save.mockResolvedValue({ ...BASE, country: 'GB', birthYear: 2000, birthMonth: 5, consentAge: 13, mustAct: false, reason: null });
    render(<ProfileForm />);
    const country = (await screen.findByLabelText('Country')) as HTMLSelectElement;
    await waitFor(() => expect(country.value).toBe('GB'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/Choose your country and the month/)).toBeTruthy();
    expect(svc.save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Month you were born'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Year you were born'), { target: { value: '2000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(svc.save).toHaveBeenCalledWith({ country: 'GB', birthYear: 2000, birthMonth: 5 }));
    expect(await screen.findByText('Saved. You can carry on.')).toBeTruthy();
  });

  it('a student below the consent age is asked for a parent email, and sees when it is pending', async () => {
    svc.get.mockResolvedValue({ ...BASE, country: 'GB', birthYear: 2015, birthMonth: 1, consentAge: 13, needsConsent: true, reason: 'CONSENT_NEEDED' });
    svc.askParent.mockResolvedValue({ ...BASE, country: 'GB', birthYear: 2015, birthMonth: 1, consentAge: 13, needsConsent: true, consentStatus: 'PENDING', parentEmailHint: 'm***@example.com', reason: 'CONSENT_NEEDED' });
    render(<ProfileForm />);
    expect(await screen.findByText('A parent or guardian needs to say yes')).toBeTruthy();
    expect(screen.getByText(/someone under 13 needs/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Parent or guardian email'), { target: { value: 'mum@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email my parent' }));
    await waitFor(() => expect(svc.askParent).toHaveBeenCalledWith('mum@example.com'));
    expect(await screen.findByText('Waiting for your parent')).toBeTruthy();
    expect(screen.getByText(/m\*\*\*@example.com/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send the email again' })).toBeTruthy();
  });

  it('says to wait when the server says too many requests, and shows a declined answer', async () => {
    svc.get.mockResolvedValue({ ...BASE, country: 'FR', birthYear: 2012, birthMonth: 1, consentAge: 15, needsConsent: true, consentStatus: 'DECLINED', reason: 'CONSENT_NEEDED' });
    svc.askParent.mockRejectedValue(new ApiError('x', 429));
    render(<ProfileForm />);
    expect(await screen.findByText('Your parent said no')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Parent or guardian email'), { target: { value: 'dad@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Email my parent' }));
    expect(await screen.findByText(/wait a few minutes/)).toBeTruthy();
  });
});

describe('parent consent page', () => {
  it('shows what is collected and records a yes, with no sign-in', async () => {
    svc.consentInfo.mockResolvedValue({ consentAge: 13 });
    svc.answer.mockResolvedValue(undefined);
    render(<ParentConsent />);
    expect(await screen.findByText(/under 13 needs a parent/)).toBeTruthy();
    expect(screen.getByText(/deleted after 90 days/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'I agree' }));
    await waitFor(() => expect(svc.answer).toHaveBeenCalledWith('abcdefghijklmnopqrstuvwx', true));
    expect(await screen.findByText(/Your child can now use the service/)).toBeTruthy();
  });

  it('records a no', async () => {
    svc.consentInfo.mockResolvedValue({ consentAge: 13 });
    svc.answer.mockResolvedValue(undefined);
    render(<ParentConsent />);
    fireEvent.click(await screen.findByRole('button', { name: 'I do not agree' }));
    await waitFor(() => expect(svc.answer).toHaveBeenCalledWith('abcdefghijklmnopqrstuvwx', false));
    expect(await screen.findByText(/will not be able to use it/)).toBeTruthy();
  });

  it('says so for a used link and for an expired link', async () => {
    svc.consentInfo.mockRejectedValue(new ApiError('x', 404));
    render(<ParentConsent />);
    expect(await screen.findByText('This link is not valid')).toBeTruthy();
    cleanup();
    svc.consentInfo.mockRejectedValue(new ApiError('x', 410));
    render(<ParentConsent />);
    expect(await screen.findByText('This link has expired')).toBeTruthy();
  });
});
