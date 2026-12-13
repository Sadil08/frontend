'use client';

import type { ReactNode } from 'react';
import { useUiSettings } from '@/ui/v2/settings';

/** Shows the v2 screen when the `ui=v2` flag is on, the existing screen otherwise (rollout rule: old screens stay until the flag goes). */
export default function FlowGate({ v2, legacy }: { v2: ReactNode; legacy: ReactNode }) {
  return <>{useUiSettings().v2 ? v2 : legacy}</>;
}
