import { Role } from '@/types';

/** FE-A2.3: where each role lands after login. */
export function roleHome(role: Role | undefined | null): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'SCHOOL_ADMIN':
      return '/school';
    case 'TEACHER':
      return '/teacher';
    case 'SCHOOL_STUDENT':
      return '/student';
    case 'STUDENT':
    default:
      return '/dashboard';
  }
}
