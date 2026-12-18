'use client';

import { AuditScreen } from '@/ui/admin/audit';
import { V2Only } from '@/ui/admin/AdminV2Frame';

export default function AdminAuditPage() {
  return (
    <V2Only name="Audit log">
      <AuditScreen />
    </V2Only>
  );
}
