import type { ReactNode } from 'react';
import { BOOTSTRAP_FORCED_SCRIPT } from '@/ui/v2/bootstrap';

/**
 * Wrapper for the v2-first screens (landing, auth, about, legal). The inline script runs while the HTML is parsed, before
 * anything below it paints, so Night loads as Night even though the root script left the flag alone. Then the page
 * itself: tokens give it the surface and ink colours; nothing here depends on the ui=v2 flag.
 */
export default function V2First({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`v2-app ${className ?? ''}`}>
      <script dangerouslySetInnerHTML={{ __html: BOOTSTRAP_FORCED_SCRIPT }} />
      {children}
    </div>
  );
}
