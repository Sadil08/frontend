"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { PaperDto } from '@/types';
import { Button, Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { TypeChip } from '@/components/v2student/legacy/kit';

/**
 * Props for PaperCard component
 */
interface PaperCardProps {
    /** Paper data */
    paper: PaperDto;
    /** Number of attempts remaining */
    attemptsRemaining?: number;
    /** Maximum attempts allowed (including purchased) */
    maxAttempts?: number;
    /** Whether the paper has been attempted */
    hasAttempted?: boolean;
    /** In-progress attempt ID if user has an ongoing attempt */
    inProgressAttemptId?: number;
    /** Whether the attempt button is disabled */
    disabled?: boolean;
    /** Context bundle ID for the paper */
    bundleId?: number;
    /** Context custom bundle ID for the paper */
    customBundleId?: number;
    /** Callback for when start button is clicked */
    onStart?: () => void;
}

/**
 * PaperCard Component
 * Displays paper information with attempt status
 * Features:
 * - Attempt status indicator
 * - Progress visualization
 * - Hover effects
 * - Responsive design
 */
export function PaperCard({
    paper,
    attemptsRemaining,
    maxAttempts,
    hasAttempted = false,
    disabled = false,
    inProgressAttemptId,
    bundleId,
    customBundleId,
}: PaperCardProps) {
    const router = useRouter();

    const getLink = (path: string) => {
        const params = new URLSearchParams();
        if (bundleId) params.append('bundleId', bundleId.toString());
        if (customBundleId) params.append('customBundleId', customBundleId.toString());
        const queryString = params.toString();
        return queryString ? `${path}?${queryString}` : path;
    };

    const effectiveDisabled = disabled && !inProgressAttemptId;
    const isResume = !!inProgressAttemptId;
    const isRetry = hasAttempted && !isResume;
    const label = effectiveDisabled
        ? customBundleId ? 'Limit reached' : 'Purchase required'
        : isResume ? 'Resume attempt' : attemptsRemaining === 0 ? 'No attempts left' : isRetry ? 'Retry paper' : 'Start attempt';

    return (
        <Card className="flex h-full flex-col gap-0 overflow-hidden !p-0" data-testid="paper-card">
            <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <TypeChip type={paper.type} />
                    {hasAttempted ? <Chip tone="positive">Attempted</Chip> : null}
                    {isResume ? <Chip tone="caution">In progress</Chip> : null}
                </div>
                <h3 className="font-serif text-step-1 font-bold leading-snug text-ink [overflow-wrap:anywhere]">{paper.name}</h3>
                <p className="line-clamp-2 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{paper.description}</p>
                <p className="mt-auto flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-step--1 text-ink-soft">
                    <span>{paper.totalMarks} marks</span>
                    {maxAttempts !== undefined ? (
                        <span className={attemptsRemaining === 0 ? 'font-semibold text-pen' : undefined}>{attemptsRemaining}/{maxAttempts} attempts left</span>
                    ) : null}
                </p>
            </div>
            <div className="flex flex-col gap-2 p-4 pt-0">
                <Button
                    variant={isResume || !hasAttempted ? 'primary' : 'secondary'}
                    disabled={effectiveDisabled}
                    onClick={() => {
                        const queryParams = new URLSearchParams();
                        if (bundleId) queryParams.append('bundleId', bundleId.toString());
                        if (customBundleId) queryParams.append('customBundleId', customBundleId.toString());
                        // Resume an in-progress attempt, retry (forceNew) after finishing one, otherwise start.
                        router.push(`/papers/${paper.id}/attempt?${queryParams.toString()}${isRetry ? '&forceNew=true' : ''}`);
                    }}
                >
                    {label}<span className="v2-sr-only">: {paper.name}</span>
                </Button>
                <div className="grid grid-cols-2 gap-2">
                    {hasAttempted ? (
                        <ButtonLink variant="secondary" href={getLink(`/papers/${paper.id}/past-attempts`)}>History<span className="v2-sr-only"> of {paper.name}</span></ButtonLink>
                    ) : null}
                    <ButtonLink variant="secondary" className={hasAttempted ? '' : 'col-span-2'} href={getLink(`/papers/${paper.id}/leaderboard`)}>Leaderboard<span className="v2-sr-only"> for {paper.name}</span></ButtonLink>
                </div>
            </div>
        </Card>
    );
}
