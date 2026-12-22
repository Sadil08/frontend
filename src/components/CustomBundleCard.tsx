"use client";

import React from 'react';
import { CustomBundleDto } from '@/services/customBundleService';
import { Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';
import { asCredits, creditWord } from '@/components/credits/v2/creditsModel';

interface CustomBundleCardProps {
    bundle: CustomBundleDto;
}

const STATUS_WORD: Record<string, string> = { CREATED: 'Draft', PURCHASED: 'Purchased', APPROVED: 'Approved' };

/** A bundle the student built. A draft goes back to the builder; the rest open their papers. */
export const CustomBundleCard: React.FC<CustomBundleCardProps> = ({ bundle }) => {
    const draft = bundle.status === 'CREATED';
    return (
        <Card className="flex h-full flex-col overflow-hidden !p-0" data-testid="custom-bundle-card">
            <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex flex-wrap gap-1.5">
                    <Chip tone="review" icon={false}>Custom bundle</Chip>
                    <Chip tone={bundle.status === 'APPROVED' ? 'positive' : bundle.status === 'PURCHASED' ? 'caution' : 'neutral'} icon={bundle.status === 'APPROVED' ? 'tick' : false}>
                        {STATUS_WORD[bundle.status] ?? bundle.status}
                    </Chip>
                </div>
                <h3 className="font-serif text-step-1 font-bold leading-snug text-ink [overflow-wrap:anywhere]">{bundle.name}</h3>
                {bundle.description ? <p className="line-clamp-3 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{bundle.description}</p> : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-sunken px-4 py-3">
                <p className="text-step--1 text-ink-soft">
                    {bundle.paperIds.length} {bundle.paperIds.length === 1 ? 'paper' : 'papers'}, <span className="font-semibold tabular-nums text-ink">{creditWord(asCredits(bundle.totalPrice))}</span>
                </p>
                <ButtonLink href={draft ? '/bundles/create-custom' : `/custom-bundles/${bundle.id}`} variant={draft ? 'secondary' : 'primary'}>
                    {draft ? 'Edit draft' : 'View papers'}<span className="v2-sr-only">: {bundle.name}</span>
                </ButtonLink>
            </div>
        </Card>
    );
};
