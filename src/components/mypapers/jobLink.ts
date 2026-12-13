import { MyPaperSummary } from '@/types/marking';

export interface JobLink {
  href: string;
  label: string;
}

/**
 * The marking page a student should be sent to for a paper that is being or has been marked, or null.
 * The paper statuses MARKING and MARKED both have a latest MARKING job; its state says what to call the link.
 */
export function jobLinkFor(p: Pick<MyPaperSummary, 'status' | 'latestJobId' | 'latestJobState'>): JobLink | null {
  if (!p.latestJobId || (p.status !== 'MARKING' && p.status !== 'MARKED')) return null;
  const href = `/jobs/${p.latestJobId}`;
  switch (p.latestJobState) {
    case 'AWAITING_REVIEW':
      return { href, label: 'Check what we read' };
    case 'DONE':
      return { href, label: 'See result' };
    case 'FAILED':
      return { href, label: 'See what happened' };
    default:
      return { href, label: p.status === 'MARKED' ? 'See result' : 'Continue' };
  }
}
