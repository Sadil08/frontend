'use client';

import { useEffect, useState } from 'react';
import { ButtonLink } from '@/ui/v2/Button';

/**
 * Phone-only bar with the main call to action, shown once the hero button has scrolled out of view. It sits above the home
 * indicator (safe-area inset) and the page keeps matching bottom padding so it never covers the last line of content.
 */
export default function StickyCta({ targetId, label, href }: { targetId: string; label: string; href: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [targetId]);
  if (!show) return null;
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface-raised px-[14px] pt-2 md:hidden"
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
      data-testid="sticky-cta"
    >
      <ButtonLink href={href} size="lg" className="w-full">
        {label}
      </ButtonLink>
    </div>
  );
}
