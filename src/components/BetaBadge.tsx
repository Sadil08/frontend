'use client';

import { useFeatures } from '@/services/featureService';

/** Shown in the top bar while the server says the product is still in testing (APP_BETA=true). */
export default function BetaBadge() {
  const { beta } = useFeatures();
  if (!beta) return null;
  return (
    <span data-testid="beta-badge" className="rounded-full border border-line bg-caution-soft px-2 py-0.5 text-step--1 font-semibold text-ink" title="Ediwell is still in testing. Things may change.">
      Beta
    </span>
  );
}
