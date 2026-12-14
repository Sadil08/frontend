"use client";

import { useParams, useSearchParams } from 'next/navigation';
import { AttemptResults } from '@/components/AttemptResults';
import StudentPage from '@/components/v2student/legacy/StudentPage';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';

/**
 * Attempt Details Page
 * Displays comprehensive results for a specific paper attempt with weighted scoring
 */
export default function AttemptDetailsPage() {
    const params = useParams();
    const searchParams = useSearchParams();
    const bundleId = searchParams.get('bundleId');
    const getLink = (path: string) => (bundleId ? `${path}?bundleId=${bundleId}` : path);
    const attemptId = Number(params.attemptId);
    const paperId = Number(params.id);

    return (
        <StudentPage>
            <ButtonLink href={getLink(`/papers/${paperId}/past-attempts`)} variant="quiet" className="mb-4 -ml-4">Back to past attempts</ButtonLink>
            <AttemptResults attemptId={attemptId} />
        </StudentPage>
    );
}
