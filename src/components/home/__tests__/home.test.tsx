// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));
vi.mock('@/services/tryService', () => ({ tryService: { page: () => Promise.resolve({ enabled: false }) } }));

import ExamStrip, { EXAMS } from '../ExamStrip';
import RedPenHero from '../RedPenHero';
import WatchItWork from '../WatchItWork';
import PublicNav from '@/components/v2/PublicNav';

afterEach(cleanup);

describe('home page pieces', () => {
  it('says Ready only for the exams whose papers can be marked', () => {
    expect(EXAMS.filter((e) => e.status === 'Ready').map((e) => e.name)).toEqual(['Cambridge', 'Edexcel']);
  });

  it('says what is missing when an exam is picked', () => {
    render(<ExamStrip />);
    fireEvent.click(screen.getByRole('button', { name: /SAT/ }));
    expect(screen.getByText(/SAT past papers and marking are not available/)).toBeTruthy();
  });

  it('points to sign-up while the trial is off, and draws without animation support', () => {
    vi.stubGlobal('requestAnimationFrame', undefined);
    render(<RedPenHero />);
    render(<WatchItWork />);
    expect(screen.getByRole('link', { name: 'Mark my first paper free' }).getAttribute('href')).toBe('/register');
    vi.unstubAllGlobals();
  });

  it('opens the menu on a phone and closes it with Escape', () => {
    render(<PublicNav />);
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('navigation', { name: 'Menu' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('navigation', { name: 'Menu' })).toBeNull();
  });
});
