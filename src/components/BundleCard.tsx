"use client";

import { asCredits, creditWord } from '@/components/credits/v2/creditsModel';
import React from 'react';
import { StudentBundleAccess } from '@/types';
import { Card, Chip } from '@/ui/v2';
import { LinkButton as ButtonLink } from '@/components/v2student/legacy/LinkButton';

interface BundleCardProps {
  /** Bundle access data with flat structure from backend */
  bundleAccess: StudentBundleAccess;
}

/** A bundle the student owns. One clear action: open its papers. */
export const BundleCard: React.FC<BundleCardProps> = ({ bundleAccess }) => (
  <Card className="flex h-full flex-col overflow-hidden !p-0" data-testid="owned-bundle-card">
    <div className="flex flex-1 flex-col gap-2 p-4">
      <div className="flex flex-wrap gap-1.5">
        <Chip tone="neutral" icon={false}>{bundleAccess.examTypeName}</Chip>
        {bundleAccess.isPastPaper ? <Chip tone="caution" icon={false}>Past paper</Chip> : null}
      </div>
      <h3 className="font-serif text-step-1 font-bold leading-snug text-ink [overflow-wrap:anywhere]">{bundleAccess.bundleName}</h3>
      <p className="line-clamp-3 text-step-0 text-ink-soft [overflow-wrap:anywhere]">{bundleAccess.bundleDescription}</p>
      {bundleAccess.subjectName || bundleAccess.lessonName ? (
        <p className="text-step--1 text-ink-soft">{[bundleAccess.subjectName, bundleAccess.lessonName].filter(Boolean).join(' / ')}</p>
      ) : null}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-sunken px-4 py-3">
      <p className="font-serif text-step-1 font-bold tabular-nums text-ink">
        <span className="v2-sr-only">Price </span>
        {creditWord(asCredits(bundleAccess.price))}
      </p>
      <ButtonLink href={`/bundles/${bundleAccess.bundleId}/papers`}>
        View papers<span className="v2-sr-only">: {bundleAccess.bundleName}</span>
      </ButtonLink>
    </div>
  </Card>
);
