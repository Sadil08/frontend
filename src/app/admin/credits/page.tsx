'use client';

import { CreditsScreen } from '@/ui/admin/credits';
import { V2Only } from '@/ui/admin/AdminV2Frame';

export default function AdminCreditsPage() {
  return (
    <V2Only name="Credits ledger">
      <CreditsScreen />
    </V2Only>
  );
}
