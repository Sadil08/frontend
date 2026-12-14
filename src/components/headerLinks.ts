import type { Role } from '@/types';

export interface HeaderLink {
  href: string;
  label: string;
}

const link = (href: string, label: string): HeaderLink => ({ href, label });

const STUDENT_LINKS = (dashboard: string): HeaderLink[] => [
  link('/bundles', 'Bundles'),
  link('/start', 'Mark my paper'),
  link('/my-papers', 'My uploads'),
  link('/notes', 'Notes'),
  link('/notebook', 'Notebook'),
  link('/dashboard', dashboard),
  link('/student', 'My Classes'),
  link('/student/join', 'Join Class'),
  link('/feedback', 'Feedback'),
];

const BY_ROLE: Record<Role, HeaderLink[]> = {
  STUDENT: STUDENT_LINKS('Dashboard'),
  SCHOOL_STUDENT: STUDENT_LINKS('My Papers'),
  ADMIN: [link('/admin', 'Admin Panel'), link('/admin/analytics', 'Analytics'), link('/admin/settings', 'Settings'), link('/admin/feedback', 'Reviews & Improvements'), link('/admin/schools', 'Schools')],
  SCHOOL_ADMIN: [link('/school', 'School'), link('/school/classes', 'Classes'), link('/school/teachers', 'Teachers'), link('/school/papers', 'Papers')],
  TEACHER: [link('/teacher', 'My Classes'), link('/teacher/papers', 'Papers')],
};

/** The old header's links by role. It now only shows when the new look is switched off, or on routes without a v2 shell. */
export function navLinks(role: Role | undefined | null): HeaderLink[] {
  const own = role ? BY_ROLE[role] ?? [] : [link('/bundles', 'Bundles')];
  return [link('/', 'Home'), ...own];
}
