// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const { lesson, catalog } = vi.hoisted(() => ({ lesson: vi.fn(), catalog: vi.fn() }));
vi.mock('@/services/studyService', () => ({ studyService: { catalog, lesson, unlock: vi.fn() } }));
vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: null, loading: false }) }));

import Library from '../Library';
import LibraryLesson from '../LibraryLesson';

const summary = (number: number, free: boolean) => ({ slug: `l${number}`, number, title: `Lesson ${number}`, summary: 's', minutes: 10, free });
const open = { enabled: true, priceCredits: 1000, subjects: [{ id: 'sat-math', exam: 'SAT', title: 'SAT Math', unlocked: false, lessons: [summary(1, true), summary(3, false)] }] };

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('lesson library', () => {
  it('links the free lesson and locks the paid one', async () => {
    catalog.mockResolvedValue(open);
    render(<Library />);
    await waitFor(() => expect(screen.getByText('Locked')).toBeTruthy());
    expect(screen.getByRole('link', { name: /Lesson 1/ }).getAttribute('href')).toBe('/lessons/library/sat-math/l1');
    expect(screen.queryByRole('link', { name: /Lesson 3/ })).toBeNull();
  });

  it('never asks the server for a lesson that is locked', async () => {
    catalog.mockResolvedValue(open);
    render(<LibraryLesson subject="sat-math" slug="l3" />);
    await waitFor(() => expect(screen.getByText('This lesson is part of the paid subject.')).toBeTruthy());
    expect(lesson).not.toHaveBeenCalled();
  });

  it('shows nothing when the library is switched off', async () => {
    catalog.mockResolvedValue({ enabled: false, priceCredits: 0, subjects: [] });
    const { container } = render(<Library />);
    await waitFor(() => expect(catalog).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
});
