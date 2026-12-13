import { Chip, type ChipTone } from '@/ui/v2/Chip';
import type { IconName } from '@/ui/v2/icons';
import type { MyPaperSummary } from '@/types/marking';

interface Look {
  label: string;
  tone: ChipTone;
  icon: IconName | false;
}

/** Paper status words. Every status is a word plus an icon plus a tone: never colour alone. */
const LOOK: Record<string, Look> = {
  DRAFT: { label: 'Draft', tone: 'neutral', icon: 'doc' },
  READING: { label: 'Reading questions', tone: 'accent', icon: 'queue' },
  READY: { label: 'Ready to answer', tone: 'positive', icon: 'tick' },
  FAILED: { label: 'Needs attention', tone: 'pen', icon: 'cross' },
  MARKING: { label: 'Marking', tone: 'accent', icon: 'queue' },
  AWAITING_REVIEW: { label: 'Needs your check', tone: 'review', icon: 'wave' },
  MARKED: { label: 'Marked', tone: 'positive', icon: 'tick' },
};

const humanise = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

export function statusLook(status: string): Look {
  return LOOK[status] ?? { label: humanise(status), tone: 'neutral', icon: 'info' };
}

/** What the list shows for a paper: marking papers that wait on the student show "Needs your check". */
export function displayStatus(p: Pick<MyPaperSummary, 'status' | 'latestJobState'>): string {
  if (p.status === 'MARKING' && p.latestJobState === 'AWAITING_REVIEW') return 'AWAITING_REVIEW';
  if (p.status === 'MARKING' && p.latestJobState === 'FAILED') return 'FAILED';
  return p.status;
}

export default function StatusChipV2({ status }: { status: string }) {
  const l = statusLook(status);
  return <Chip tone={l.tone} icon={l.icon}>{l.label}</Chip>;
}

export interface PaperAction {
  href: string;
  label: string;
}

/**
 * The one thing to do next with a paper, as a link. Marking papers link to the job page (progress, check what we
 * read, result), so a student who left the page can always get back to the stepper from My uploads or Start.
 */
export function nextAction(p: Pick<MyPaperSummary, 'id' | 'status' | 'latestJobId' | 'latestJobState'>): PaperAction {
  if ((p.status === 'MARKING' || p.status === 'MARKED') && p.latestJobId) {
    const href = `/jobs/${p.latestJobId}`;
    switch (p.latestJobState) {
      case 'AWAITING_REVIEW':
        return { href, label: 'Check what we read' };
      case 'DONE':
        return { href, label: 'See result' };
      case 'FAILED':
        return { href, label: 'See what happened' };
      default:
        return { href, label: p.status === 'MARKED' ? 'See result' : 'See progress' };
    }
  }
  switch (p.status) {
    case 'READY':
      return { href: `/my-papers/${p.id}/workspace`, label: 'Start answering' };
    case 'READING':
      return { href: `/my-papers/${p.id}`, label: 'See progress' };
    case 'DRAFT':
      return { href: `/my-papers/${p.id}`, label: 'Read questions' };
    default:
      return { href: `/my-papers/${p.id}`, label: 'Open' };
  }
}
