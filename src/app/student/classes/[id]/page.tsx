"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { studentSchoolService } from '@/services/studentSchoolService';
import { SchoolPaperDto } from '@/types/school';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { Busy, Empty, PageHead } from '@/components/v2student/legacy/kit';
import { Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';

function ClassPapers() {
  const params = useParams();
  const classId = Number(params?.id);
  const [papers, setPapers] = useState<SchoolPaperDto[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchPapers = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      setPapers(await studentSchoolService.assignedPapers(classId));
    } catch {
      /* toast handled by apiClient */
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchPapers();
  }, [fetchPapers]);

  return (
    <>
      <ButtonLink href="/student" variant="quiet" className="mb-2 -ml-4">Back to my classes</ButtonLink>
      <PageHead title="Assigned papers" lead="Papers your teacher has assigned to this class." />
      {loading ? <Busy label="Loading papers" /> : null}
      {!loading && papers.length === 0 ? <Empty title="Nothing assigned yet">No papers assigned yet.</Empty> : null}
      {papers.length > 0 ? (
        <ul className="flex flex-col gap-3" aria-label="Assigned papers">
          {papers.map((p) => (
            <li key={p.id}>
              <Card className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                <div className="min-w-0 flex-1 basis-56">
                  <h2 className="font-serif text-step-1 font-bold text-ink [overflow-wrap:anywhere]">{p.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-step--1 text-ink-soft">
                    <span>{p.type}</span>
                    {p.timeLimitMinutes ? <Chip tone="neutral" icon={false}>{p.timeLimitMinutes} min</Chip> : null}
                    {p.resultsReleased ? <Chip tone="positive">Results out</Chip> : null}
                  </div>
                </div>
                <ButtonLink href={`/student/papers/${p.id}/attempt`}>Open<span className="v2-sr-only">: {p.name}</span></ButtonLink>
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

export default function StudentClassPapersPage() {
  return (
    <StudentPage roles={['SCHOOL_STUDENT']}>
      <ClassPapers />
    </StudentPage>
  );
}
