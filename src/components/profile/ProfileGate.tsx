'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { profileService } from '@/services/profileService';

/**
 * Sends a student who must still give their country and age, or whose parent has not yet agreed, to /welcome.
 * Renders nothing. If the profile cannot be loaded the student is left alone: the server refuses uploads and AI anyway.
 */
export default function ProfileGate() {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    // /parent-consent: a parent often opens the link on the child's signed-in device and must not be sent to the child's form
    if (pathname === '/welcome' || pathname?.startsWith('/parent-consent')) return;
    let gone = false;
    (async () => {
      try {
        const p = await profileService.get(true);
        if (!gone && p.mustAct) router.replace('/welcome');
      } catch {
        /* leave the student where they are */
      }
    })();
    return () => {
      gone = true;
    };
  }, [pathname, router]);
  return null;
}
