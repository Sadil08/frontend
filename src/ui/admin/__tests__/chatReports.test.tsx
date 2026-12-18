// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminOpsService } from '@/services/adminOpsService';
import { ChatReportsScreen } from '../chatReports';

vi.mock('@/services/adminOpsService', async (orig) => {
  const real = await orig<typeof import('@/services/adminOpsService')>();
  return { ...real, adminOpsService: { chatReports: vi.fn() } };
});
const reports = vi.mocked(adminOpsService.chatReports);

beforeEach(() => {
  reports.mockReset();
});
afterEach(cleanup);

describe('reported answers screen', () => {
  it('lists what the student said, their question and the answer', async () => {
    reports.mockResolvedValue({ content: [{ id: 'r1', userId: 7, reason: 'wrong sign', question: 'Is it right?', answer: 'No.', createdAt: '2026-12-15T10:00:00' }], totalPages: 1, totalElements: 1, number: 0, size: 20 } as never);
    render(<ChatReportsScreen />);
    expect(await screen.findAllByText('wrong sign')).not.toHaveLength(0);
    expect(screen.getAllByText('Is it right?').length).toBeGreaterThan(0);
    expect(screen.getAllByText('No.').length).toBeGreaterThan(0);
  });

  it('says so when there are none', async () => {
    reports.mockResolvedValue({ content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 } as never);
    render(<ChatReportsScreen />);
    expect(await screen.findByText('No reports')).toBeTruthy();
  });
});
