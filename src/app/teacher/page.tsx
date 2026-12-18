"use client";

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Callout, Chip, Icon } from '@/ui/v2';
import { useAuth } from '@/context/AuthContext';
import { schoolClassService, enrolmentReviewService } from '@/services/schoolService';
import { SchoolClassDto } from '@/types/school';

/** A clickable class card that surfaces the number of pending join requests (word + icon, not colour alone). */
function ClassChip({ cls, pending }: { cls: SchoolClassDto; pending: number }) {
  return (
    <Link href={`/teacher/classes/${cls.id}`} className="v2-focus v2-state block rounded-t-lg border border-line bg-surface-raised p-4 no-underline hover:border-accent" style={{ textDecoration: 'none' }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-serif text-step-1 font-semibold text-ink">
            <Icon name="people" size={20} className="shrink-0 text-accent" />
            <span className="min-w-0 break-words">{cls.name}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {cls.subject && <span className="text-step--1 text-ink-soft">{cls.subject}</span>}
            {cls.yearGroup && <Chip tone="neutral" icon={false}>{cls.yearGroup}</Chip>}
            <Chip tone="accent" icon={false}>{cls.classCode}</Chip>
            {pending > 0 && <Chip tone="review">{pending} to review</Chip>}
          </div>
        </div>
      </div>
    </Link>
  );
}

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [classes, setClasses] = useState<SchoolClassDto[]>([]);
  const [pendingByClass, setPendingByClass] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    try {
      const all = await schoolClassService.list();
      // The endpoint returns all classes in the school; show only the ones this teacher teaches.
      const mine = user ? all.filter((c) => (c.teacherIds || []).includes(user.id) || c.teacherId === user.id) : all;
      setClasses(mine);
      // Surface pending join requests per class so teachers know where to act.
      const counts = await Promise.all(mine.map(async (c) => {
        try {
          const pend = await enrolmentReviewService.list(c.id, 'PENDING');
          return [c.id, pend.length] as const;
        } catch {
          return [c.id, 0] as const;
        }
      }));
      setPendingByClass(Object.fromEntries(counts));
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  return (
    <>
      <div>
        <p className="text-step--1 font-semibold uppercase tracking-wide text-ink-soft">Teaching</p>
        <h1 className="font-serif text-step-3 font-semibold">My classes</h1>
        <p className="mt-1 text-ink-soft">Review join requests, enrol students and manage your classes. Open a class to start.</p>
      </div>
      {loading ? (
        <p role="status" className="py-6 text-ink-soft">Loading your classes…</p>
      ) : classes.length === 0 ? (
        <Callout tone="info" title="No classes yet">
          <p>You don&apos;t teach any classes yet. Ask your school admin to assign you.</p>
        </Callout>
      ) : (
        <div className="stf-grid">
          {classes.map((c) => <ClassChip key={c.id} cls={c} pending={pendingByClass[c.id] || 0} />)}
        </div>
      )}
    </>
  );
}
