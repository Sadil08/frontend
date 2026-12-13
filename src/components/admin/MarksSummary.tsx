import React from 'react';
import { Card } from 'antd';
import { AdminPaperDto } from '@/types/admin';

interface MarksSummaryProps {
    paper: AdminPaperDto;
}

/**
 * Marks Allocation Summary Component
 * Shows total allocated marks from questions vs paper's total marks
 * Displays color-coded alerts for different scaling scenarios
 */
export const MarksSummary: React.FC<MarksSummaryProps> = ({ paper }) => {
    const totalAllocated = paper.questions.reduce((sum, q) => sum + q.marks, 0);
    const paperTotal = paper.totalMarks;

    const renderScalingAlert = () => {
        if (!paperTotal) {
            return (
                <div className="bg-caution-soft border-l-4 border-caution p-3 rounded">
                    <div className="flex items-start gap-2">
                        <span className="text-caution text-lg">⚠️</span>
                        <div>
                            <p className="font-semibold text-caution">Total Marks Not Set</p>
                            <p className="text-sm text-caution">
                                Please set the paper&apos;s total marks in the paper settings.
                                Without this, final scores cannot be calculated properly.
                            </p>
                        </div>
                    </div>
                </div>
            );
        }

        if (totalAllocated > paperTotal) {
            const scaleFactor = ((paperTotal / totalAllocated) * 100).toFixed(1);
            return (
                <div className="bg-caution-soft border-l-4 border-caution p-3 rounded">
                    <div className="flex items-start gap-2">
                        <span className="text-caution text-lg">⚠️</span>
                        <div>
                            <p className="font-semibold text-caution">Scores Will Scale Down</p>
                            <p className="text-sm text-caution">
                                Allocated marks ({totalAllocated}) exceed paper total ({paperTotal}).
                                Final scores will be scaled to {scaleFactor}% of raw scores.
                            </p>
                            <p className="text-xs text-caution mt-1">
                                Example: Student scoring {totalAllocated}/{totalAllocated} will get {paperTotal}/{paperTotal}
                            </p>
                        </div>
                    </div>
                </div>
            );
        }

        if (totalAllocated < paperTotal) {
            const scaleFactor = ((paperTotal / totalAllocated) * 100).toFixed(1);
            return (
                <div className="bg-accent-soft border-l-4 border-accent p-3 rounded">
                    <div className="flex items-start gap-2">
                        <span className="text-accent text-lg">ℹ️</span>
                        <div>
                            <p className="font-semibold text-accent-strong">Scores Will Scale Up</p>
                            <p className="text-sm text-accent-strong">
                                Allocated marks ({totalAllocated}) are less than paper total ({paperTotal}).
                                Final scores will be scaled to {scaleFactor}% of raw scores.
                            </p>
                            <p className="text-xs text-accent mt-1">
                                Example: Student scoring {totalAllocated}/{totalAllocated} will get {paperTotal}/{paperTotal}
                            </p>
                        </div>
                    </div>
                </div>
            );
        }

        return (
            <div className="bg-positive-soft border-l-4 border-positive p-3 rounded">
                <div className="flex items-start gap-2">
                    <span className="text-positive text-lg">✅</span>
                    <div>
                        <p className="font-semibold text-positive">Perfect Match - No Scaling</p>
                        <p className="text-sm text-positive">
                            Allocated marks equal paper total marks. Student scores will not be scaled.
                        </p>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <Card className="mb-6 bg-gradient-to-r from-accent-soft to-surface-raised border-line-strong">
            <div className="space-y-3">
                <div className="flex justify-between items-center">
                    <div>
                        <span className="text-sm font-semibold text-ink-soft uppercase">Total Allocated Marks</span>
                        <div className="text-3xl font-bold text-accent">
                            {totalAllocated}
                        </div>
                        <span className="text-xs text-ink-faint">Sum of all question marks</span>
                    </div>
                    <div className="text-center px-4">
                        <div className="text-4xl text-ink-faint">→</div>
                    </div>
                    <div className="text-right">
                        <span className="text-sm font-semibold text-ink-soft uppercase">Paper Total Marks</span>
                        <div className="text-3xl font-bold text-accent">
                            {paperTotal ?? <span className="text-caution">Not Set</span>}
                        </div>
                        <span className="text-xs text-ink-faint">Final score scale</span>
                    </div>
                </div>

                {/* Scaling Alerts */}
                {renderScalingAlert()}
            </div>
        </Card>
    );
};
