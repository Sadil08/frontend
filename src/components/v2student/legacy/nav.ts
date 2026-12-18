import { translate, type MessageKey } from '@/i18n';
import type { Role } from '@/types';
import type { NavItem } from '@/ui/v2';

type T = (k: MessageKey) => string;
const english: T = (k) => translate('en', k);

export const STUDENT_ROLES: Role[] = ['STUDENT', 'SCHOOL_STUDENT'];

export function isStudentRole(role: Role | string | undefined | null): boolean {
  return !!role && (STUDENT_ROLES as string[]).includes(role);
}

/** Main navigation: Start, My uploads, Notes, Bundles (students could not find bundles from the menu alone). Cart and custom bundles are not here. */
export function mainNav(pathname: string | null, t: T = english): NavItem[] {
  const at = (p: string) => !!pathname && (pathname === p || pathname.startsWith(`${p}/`));
  return [
    { href: '/start', label: t('nav.start'), icon: 'home', current: at('/start') },
    { href: '/my-papers', label: t('nav.uploads'), icon: 'doc', current: at('/my-papers') || at('/jobs') },
    { href: '/notes', label: t('nav.notes'), icon: 'book', current: at('/notes') || at('/notebook') },
    { href: '/bundles', label: t('menu.bundles'), icon: 'queue', current: at('/bundles') },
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
export function menuLinks(role: Role | string | undefined | null, t: T = english): MenuLink[] {
  const links: MenuLink[] = [{ href: '/bundles', label: t('menu.bundles') }];
  if (isStudentRole(role)) {
    links.push(
      { href: '/dashboard', label: t('menu.myBundles') },
      { href: '/bundles/create-custom', label: t('menu.buildBundle') },
      { href: '/cart', label: t('menu.cart') },
      { href: '/student', label: t('menu.classes') },
      { href: '/student/join', label: t('menu.joinClass') },
      { href: '/feedback', label: t('menu.feedback') },
      { href: '/welcome', label: t('menu.profile') },
    );
  }
  return links;
}
