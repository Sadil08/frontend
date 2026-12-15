'use client';

import { Card, Chip, type IconName } from '@/ui/v2';
import type { ChipTone } from '@/ui/v2/Chip';
import { useLoad } from '@/components/mypapers/useLoad';
import { reportService, type AttemptReport as Report, type Trend } from '@/services/reportService';

const TREND: Record<Trend, { word: string; tone: ChipTone; icon?: IconName }> = {
  UP: { word: 'Better than last time', tone: 'positive' },
  DOWN: { word: 'Lower than last time', tone: 'pen' },
  SAME: { word: 'Same as last time', tone: 'neutral', icon: 'tick' },
  NEW: { word: 'First time', tone: 'accent' },
  MISSED: { word: 'Not in the last attempt', tone: 'neutral' },
};

export function TrendChip({ trend }: { trend: Trend }) {
  const t = TREND[trend];
  return (
    <Chip tone={t.tone} icon={t.icon}>
      <span data-trend={trend}>{t.word}</span>
    </Chip>
  );
}

/** Shows nothing at all when the report cannot be loaded: the result above it is complete without it. */
export default function AttemptReport({ paperId }: { paperId: string | number }) {
  const { data } = useLoad(() => reportService.forPaper(paperId), [paperId]);
  if (!data) return null;
  return <ReportBody r={data} />;
}

export function ReportBody({ r }: { r: Report }) {
  const many = r.attempts.length > 1;
  return (
    <Card aria-labelledby="v2-report-h" role="region" className="flex flex-col gap-4 sm:p-6" data-testid="attempt-report">
      <h2 id="v2-report-h" className="font-serif text-step-2 font-semibold">
        {many ? 'How you are improving' : 'Your topics'}
      </h2>

      {many ? (
        <ol aria-label="Your attempts" className="m-0 flex list-none flex-wrap gap-3 p-0">
          {r.attempts.map((a) => (
            <li key={a.jobId} className="rounded-lg border border-line px-3 py-2">
              <span className="block text-step--1 text-ink-soft">Attempt {a.n}</span>
              <strong className="tabular-nums">
                {a.awarded} / {a.available}
              </strong>{' '}
              <span className="tabular-nums text-ink-soft">({a.percent}%)</span>
            </li>
          ))}
        </ol>
      ) : null}

      {r.weakest.length ? (
        <p className="m-0">
          Work on these first: <strong>{r.weakest.join(', ')}</strong>.
        </p>
      ) : (
        <p className="m-0">No weak topics: you got the marks on everything we could group.</p>
      )}

      <ul aria-label="Marks by topic" className="m-0 flex list-none flex-col gap-3 p-0">
        {r.topics.map((t) => (
          <li key={t.topic} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{t.topic}</span>
              <span className="flex items-center gap-2">
                <span className="tabular-nums">
                  {t.awarded} / {t.available} ({t.percent}%)
                </span>
                {many ? <TrendChip trend={t.trend} /> : null}
              </span>
            </div>
            <div role="meter" aria-label={`${t.topic} marks`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={t.percent} className="h-2 w-full overflow-hidden rounded-pill bg-surface-sunken">
              <i className="block h-full bg-accent" style={{ width: `${t.percent}%` }} />
            </div>
            {many && t.previousPercent !== null ? <span className="text-step--1 text-ink-soft">Last time {t.previousPercent}%</span> : null}
          </li>
        ))}
      </ul>

      {many ? (
        <div>
          <table className="w-full table-fixed text-left text-step-0">
            <caption className="mb-1 text-left font-semibold">Each question, attempt by attempt</caption>
            <thead>
              <tr>
                <th scope="col" className="pr-3">Question</th>
                {r.attempts.map((a) => (
                  <th key={a.jobId} scope="col" className="pr-3">Attempt {a.n}</th>
                ))}
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              {r.questions.map((q) => (
                <tr key={q.label}>
                  <th scope="row" className="pr-3 font-semibold">{q.label}</th>
                  {q.marks.map((m, i) => (
                    <td key={i} className="pr-3 tabular-nums">{m === null ? '–' : `${m} / ${q.max}`}</td>
                  ))}
                  <td><TrendChip trend={q.trend} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </Card>
  );
}
