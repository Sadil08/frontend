'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { rememberReturn } from '@/components/community/returnTo';
import { useAuth } from '@/context/AuthContext';
import { studyService, type LessonProgress } from '@/services/studyService';
import { ButtonLink } from '@/ui/v2/Button';

/** The signed-in student's lessons: parts finished and the best mark on each written question. */
export default function Progress() {
  const { user, loading } = useAuth();
  const [rows, setRows] = useState<LessonProgress[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (user) studyService.progress().then(setRows).catch(() => setFailed(true));
  }, [user]);

  if (loading) return <p className="text-ink-soft">Loading…</p>;
  if (!user) return <div onClickCapture={() => rememberReturn('/lessons')}><p className="mb-3 text-ink">Sign in to see your lesson progress.</p><ButtonLink href="/login">Sign in</ButtonLink></div>;
  if (failed) return <p className="text-pen">Your progress did not load. Please refresh.</p>;
  if (!rows) return <p className="text-ink-soft">Loading…</p>;
  if (rows.length === 0) return <p className="text-ink">Nothing yet. <Link href="/lessons" className="font-semibold text-accent underline">Start a lesson</Link></p>;
  return (
    <ul className="flex list-none flex-col gap-3 p-0">
      {rows.map((r) => (
        <li key={`${r.subjectId}/${r.slug}`} className="rounded-t-lg border border-line bg-surface-raised p-4">
          <Link href={`/lessons/library/${r.subjectId}/${r.slug}`} className="v2-focus font-serif text-step-2 font-bold text-accent underline">{r.title}</Link>
          <p className="mt-1 text-ink">{r.partsDone} of {r.partsTotal} parts done</p>
          <p className="text-ink">{r.questionsTried} of {r.questionsTotal} handwritten questions marked{r.questionsTried > 0 && ` · ${r.marks} of ${r.marksTried} marks`}</p>
        </li>
      ))}
    </ul>
  );
}
