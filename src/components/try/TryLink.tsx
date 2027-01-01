'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { tryService } from '@/services/tryService';

/** A link to /try, shown only where the server has it switched on. */
export default function TryLink() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let gone = false;
    tryService.page().then((p) => { if (!gone) setOpen(p.enabled); });
    return () => { gone = true; };
  }, []);
  return open ? (
    <p className="text-step-0">
      <Link href="/try" className="v2-focus inline-flex min-h-[44px] items-center font-semibold text-accent underline">
        Try one question now, no sign-in
      </Link>
    </p>
  ) : null;
}
