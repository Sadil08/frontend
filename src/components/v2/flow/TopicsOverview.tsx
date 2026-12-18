'use client';

import { useLoad } from '@/components/mypapers/useLoad';
import { reportService } from '@/services/reportService';
import { Card } from '@/ui/v2/Card';

/** Every topic across all the student's marked papers (the newest attempt of each), weakest first. Hidden until there is one. */
export default function TopicsOverview() {
  const { data } = useLoad(() => reportService.topics(), []);
  if (!data || data.length === 0) return null;
  return (
    <Card aria-labelledby="topics-h" role="region" className="flex flex-col gap-3" data-testid="topics-overview">
      <h2 id="topics-h" className="font-serif text-step-2 font-semibold text-ink">
        Your topics, across all papers
      </h2>
      <p className="m-0 text-step-0 text-ink-soft">The weakest are first. Practise those next.</p>
      <ul aria-label="Marks by topic across papers" className="m-0 flex list-none flex-col gap-3 p-0">
        {data.map((t) => (
          <li key={t.topic} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{t.topic}</span>
              <span className="tabular-nums">
                {t.awarded} / {t.available} ({t.percent}%) <span className="text-ink-soft">in {t.papers} {t.papers === 1 ? 'paper' : 'papers'}</span>
              </span>
            </div>
            <div role="meter" aria-label={`${t.topic} marks`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={t.percent} className="h-2 w-full overflow-hidden rounded-pill bg-surface-sunken">
              <i className="block h-full bg-accent" style={{ width: `${t.percent}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
