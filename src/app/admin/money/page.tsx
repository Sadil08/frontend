'use client';

import { MoneyScreen } from '@/ui/admin/money';
import { V2Only } from '@/ui/admin/AdminV2Frame';

export default function AdminMoneyPage() {
  return (
    <V2Only name="Money">
      <MoneyScreen />
    </V2Only>
  );
}
