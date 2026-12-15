'use client';

import { AiCreditsScreen } from '@/ui/admin/aiCredits';
import { V2Only } from '@/ui/admin/AdminV2Frame';

export default function AdminAiCreditsPage() {
  return (
    <V2Only name="AI credits">
      <AiCreditsScreen />
    </V2Only>
  );
}
