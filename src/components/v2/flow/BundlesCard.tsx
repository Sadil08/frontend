'use client';

import Link from 'next/link';
import { asCredits, creditWord } from '@/components/credits/v2/creditsModel';
import { useLoad } from '@/components/mypapers/useLoad';
import { bundleService } from '@/services/bundleService';
import type { PaperBundleSummaryDto } from '@/types';
import { ButtonLink } from '@/ui/v2/Button';
import { Card } from '@/ui/v2/Card';

/** A few bundles on the Start screen, so students see that ready-made papers exist. Nothing shows when there are none. */
export default function BundlesCard() {
  const bundles = useLoad<PaperBundleSummaryDto[]>(() =>
    bundleService.getBundles({ page: 0, size: 3 }).then((d) => (d?.content ?? []) as PaperBundleSummaryDto[]).catch(() => []),
  );
  if (!bundles.data?.length) return null;
  return (
    <Card className="flex flex-col gap-3 md:col-span-2 lg:col-span-3" role="group" aria-labelledby="bundles-h">
      <h2 id="bundles-h" className="font-serif text-step-2 font-semibold text-ink">Practise with paper bundles</h2>
      <p className="text-step-0 text-ink-soft">Ready-made sets of papers. You get one with credits, answer the papers here and have them marked.</p>
      <ul className="m-0 grid list-none gap-2 p-0 md:grid-cols-3">
        {bundles.data.map((b) => (
          <li key={b.id} className="min-w-0 rounded-t-md border border-line bg-surface-sunken px-3 py-1">
            <Link href={`/bundles/${b.id}`} className="v2-focus inline-flex min-h-[44px] items-center rounded-t-sm font-semibold text-accent underline underline-offset-2 [overflow-wrap:anywhere]">
              {b.name}
            </Link>
            <p className="text-step--1 tabular-nums text-ink-soft">{creditWord(asCredits(b.price))}</p>
          </li>
        ))}
      </ul>
      <div>
        <ButtonLink href="/bundles" variant="secondary">See all bundles</ButtonLink>
      </div>
    </Card>
  );
}
