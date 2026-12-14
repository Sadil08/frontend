import type { Role } from '@/types';
import type { NavItem } from '@/ui/v2';

export const STUDENT_ROLES: Role[] = ['STUDENT', 'SCHOOL_STUDENT'];

export function isStudentRole(role: Role | string | undefined | null): boolean {
  return !!role && (STUDENT_ROLES as string[]).includes(role);
}

/** Main navigation (UI-PLAN 4.1 and decision 5): Start, My uploads, Notebook. Leaderboard, progress, cart and custom bundles are not here. */
export function mainNav(pathname: string | null): NavItem[] {
  const at = (p: string) => !!pathname && (pathname === p || pathname.startsWith(`${p}/`));
  return [
    { href: '/start', label: 'Start', icon: 'home', current: at('/start') },
    { href: '/my-papers', label: 'My uploads', icon: 'doc', current: at('/my-papers') || at('/jobs') },
    { href: '/notebook', label: 'Notebook', icon: 'book', current: at('/notebook') },
  ];
}

export interface MenuLink {
  href: string;
  label: string;
}

/**
 * Links in the account menu and footer, by role. Bundles are reachable by everyone; My bundles, classes and feedback only
 * for the two student roles that use them. Other roles (admin, teacher, school admin) have their own shells.
 */
export function menuLinks(role: Role | string | undefined | null): MenuLink[] {
  const links: MenuLink[] = [{ href: '/bundles', label: 'Bundles' }];
  if (isStudentRole(role)) {
    links.push(
      { href: '/dashboard', label: 'My bundles' },
      { href: '/bundles/create-custom', label: 'Build a bundle' },
      { href: '/cart', label: 'Cart' },
      { href: '/student', label: 'My classes' },
      { href: '/student/join', label: 'Join a class' },
      { href: '/feedback', label: 'Feedback' },
    );
  }
  return links;
}
