import type { Role } from '@/types';
import { roleHome } from '@/utils/roles';

/** Where a signed-in person lands: consumer students go to Start (the home in the new flow); every other role keeps its own home. */
export function homeFor(role: Role | undefined | null): string {
  return role === 'STUDENT' || !role ? '/start' : roleHome(role);
}
