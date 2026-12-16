'use client';

import { ChatReportsScreen } from '@/ui/admin/chatReports';
import { V2Only } from '@/ui/admin/AdminV2Frame';

export default function AdminChatReportsPage() {
  return (
    <V2Only name="Reported answers">
      <ChatReportsScreen />
    </V2Only>
  );
}
