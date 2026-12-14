"use client";

import { useAuth } from '@/context/AuthContext';
import { roleHome } from '@/utils/roles';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Card } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';

function UnauthorizedContent() {
  const { user } = useAuth();
  return (
    <div className="py-8">
      <Card className="flex flex-col items-start gap-3 p-6">
        <p className="font-serif text-step-4 font-bold tabular-nums text-pen">403</p>
        <h1 className="font-serif text-step-3 font-bold text-ink">You do not have permission to open this page</h1>
        <p className="max-w-prose text-step-0 text-ink-soft">This page is for a different kind of account. You can go back to your own home.</p>
        <ButtonLink href={roleHome(user?.role)}>Go to your home</ButtonLink>
      </Card>
    </div>
  );
}

export default function UnauthorizedPage() {
  return (
    <StudentPage access="any" width="narrow">
      <UnauthorizedContent />
    </StudentPage>
  );
}
