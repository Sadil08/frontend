'use client';

import { useState } from 'react';
import answerService from '@/services/answerService';
import { Button, Callout } from '@/ui/v2';

interface Props {
    attempt: {
        id: number;
        analysisCompleted: boolean;
        analysisError?: string;
        submissionCount: number;
    };
    onRetrySuccess?: () => void;
}

/** Shown when the AI analysis of an attempt failed: says what happened and offers a retry while retries remain. */
export const AttemptStatusBanner: React.FC<Props> = ({ attempt, onRetrySuccess }) => {
    const [retrying, setRetrying] = useState(false);
    const [problem, setProblem] = useState<string | null>(null);

    // Only show if there's an error and analysis is not completed
    if (!attempt.analysisError || attempt.analysisCompleted) return null;

    const canRetry = attempt.submissionCount < 3;
    const remainingAttempts = 3 - attempt.submissionCount;

    const handleRetry = async () => {
        setRetrying(true);
        setProblem(null);
        try {
            await answerService.retryAnalysis(attempt.id);
            if (onRetrySuccess) {
                onRetrySuccess();
            }
        } catch (error: any) {
            console.error('Retry failed:', error);
            setProblem(error.response?.data?.message || 'Failed to retry the analysis.');
        } finally {
            setRetrying(false);
        }
    };

    return (
        <Callout tone="pen" title="Analysis failed" className="mb-6">
            <p className="[overflow-wrap:anywhere]">{attempt.analysisError}</p>
            {problem ? <p className="mt-2 font-semibold">{problem}</p> : null}
            <div className="mt-3">
                {canRetry ? (
                    <Button variant="danger" loading={retrying} loadingLabel="Retrying" onClick={handleRetry}>
                        Retry analysis ({remainingAttempts} attempts left)
                    </Button>
                ) : (
                    <p className="font-semibold">Maximum retries reached.</p>
                )}
            </div>
        </Callout>
    );
};
