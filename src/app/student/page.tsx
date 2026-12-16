"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Invitations, LeaveSchool } from '@/components/school/Membership';
import { enrolmentService } from '@/services/enrolmentService';
import { SchoolEnrolmentDto } from '@/types/school';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead } from '@/components/v2student/legacy/kit';
import { Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import type { ChipTone } from '@/ui/v2/Chip';

const STATUS: Record<string, { tone: ChipTone; word: string }> = {
  PENDING: { tone: 'caution', word: 'Pending' },
  ACTIVE: { tone: 'positive', word: 'Active' },
  REJECTED: { tone: 'pen', word: 'Rejected' },
  REMOVED: { tone: 'neutral', word: 'Removed' },
};

/** One class. The whole card is a link when the student is active in it; otherwise the status says why not. */
function ClassCard({ enrolment }: { enrolment: SchoolEnrolmentDto }) {
  const title = enrolment.className || `Class #${enrolment.classId}`;
  const active = enrolment.status === 'ACTIVE';
  const st = STATUS[enrolment.status] ?? { tone: 'neutral' as ChipTone, word: enrolment.status };
  return (
    <Card className="flex h-full flex-col gap-2" data-testid="class-card">
      <h2 className="font-serif text-step-1 font-bold text-ink [overflow-wrap:anywhere]">
        {active ? (
          <Link href={`/student/classes/${enrolment.classId}`} className="v2-focus inline-flex min-h-[44px] min-w-[44px] items-center rounded-t-sm text-ink no-underline hover:underline">{title}</Link>
        ) : (
          title
        )}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={st.tone}>{st.word}</Chip>
        {!active ? (
          <span className="text-step--1 text-ink-soft">
            {enrolment.status === 'PENDING' ? 'Awaiting your teacher’s approval' : 'You do not have access to this class'}
          </span>
        ) : null}
      </div>
      {active ? <ButtonLink href={`/student/classes/${enrolment.classId}`} variant="secondary" className="mt-auto self-start">Open class<span className="v2-sr-only">: {title}</span></ButtonLink> : null}
    </Card>
  );
}

function StudentHome() {
  const { user } = useAuth();
  const [enrolments, setEnrolments] = useState<SchoolEnrolmentDto[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchEnrolments = useCallback(async () => {
    setLoading(true);
    try {
      setEnrolments(await enrolmentService.mine());
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEnrolments();
  }, [fetchEnrolments]);

  // Show actionable enrolments only (a REJECTED row that was re-requested reopens as PENDING).
  const visible = enrolments.filter((e) => e.status !== 'REMOVED');

  return (
    <>
      <PageHead
        title={`My classes${user?.name ? `, ${user.name}` : ''}`}
        lead="Your classes and their papers. Pending requests appear here until a teacher approves them."
        actions={<ButtonLink href="/student/join">Join a class</ButtonLink>}
      />
      <Invitations onChange={fetchEnrolments} />
      {loading ? (
        <Busy label="Loading your classes" />
      ) : visible.length === 0 ? (
        <Empty title="No classes yet" href="/student/join" action="Join a class">You have not joined any classes yet.</Empty>
      ) : (
        <ul className="v2s-grid-cards" aria-label="Classes">
          {visible.map((e) => (
            <li key={e.id}><ClassCard enrolment={e} /></li>
          ))}
        </ul>
      )}
      <LeaveSchool onChange={fetchEnrolments} />
    </>
  );
}

export default function StudentDashboardPage() {
  // A plain STUDENT (pending, not yet a school member) and a SCHOOL_STUDENT both land here.
  return (
    <StudentPage>
      <StudentHome />
    </StudentPage>
  );
}
