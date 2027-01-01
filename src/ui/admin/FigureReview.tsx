'use client';

import { useEffect, useState } from 'react';
import { Button, Callout, Card, Chip } from '@/ui/v2';
import { getFullImageUrl } from '@/utils/imageUrl';
import { adminFigureService, boxProblem, parseBox, type Box, type FigureItem } from '@/services/adminFigureService';
import { Loading, PageHeader, useLoad } from './kit';

function Row({ paperId, item, onChanged }: { paperId: number; item: FigureItem; onChanged: (i: FigureItem) => void }) {
  const start = parseBox(item.box);
  const [box, setBox] = useState({ page: item.page ?? 1, top: start?.[0] ?? 0, left: start?.[1] ?? 0, bottom: start?.[2] ?? 500, right: start?.[3] ?? 1000 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const s = parseBox(item.box);
    setBox({ page: item.page ?? 1, top: s?.[0] ?? 0, left: s?.[1] ?? 0, bottom: s?.[2] ?? 500, right: s?.[3] ?? 1000 });
  }, [item.box, item.page]);
  const problem = boxProblem(box as Box);

  const run = async (fn: () => Promise<FigureItem>) => {
    setBusy(true);
    setError('');
    try {
      onChanged(await fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save');
    } finally {
      setBusy(false);
    }
  };
  const field = (key: keyof typeof box, label: string) => (
    <label className="flex w-24 flex-col gap-1 text-step--1 font-semibold">
      {label}
      <input
        type="number"
        className="rounded-md border border-line-strong bg-surface-raised p-2 font-normal"
        value={box[key]}
        onChange={(e) => setBox({ ...box, [key]: Number(e.target.value) })}
      />
    </label>
  );

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 font-serif text-step-1 font-semibold">
          Question {item.number}
          {item.parts.filter(Boolean).length ? ` (parts ${item.parts.filter(Boolean).join(', ')})` : ''}
        </h3>
        {item.imageUrl ? <Chip tone="positive">Picture cut out</Chip> : item.answerIsDrawing ? <Chip>Student draws the answer: no picture needed</Chip> : <Chip tone="caution">No picture</Chip>}
        {item.page ? <Chip>page {item.page}</Chip> : null}
      </div>
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={getFullImageUrl(item.imageUrl)} alt={`Figure of question ${item.number}`} className="max-h-72 w-auto max-w-full self-start rounded-md border border-line bg-surface-raised" />
      ) : null}
      {item.canRecrop ? (
        <div className="flex flex-wrap items-end gap-3">
          {field('page', 'Page')}
          {field('top', 'Top')}
          {field('left', 'Left')}
          {field('bottom', 'Bottom')}
          {field('right', 'Right')}
          <Button onClick={() => void run(() => adminFigureService.recrop(paperId, item.number, box as Box))} loading={busy} loadingLabel="Cutting" disabled={!!problem}>
            Cut again
          </Button>
        </div>
      ) : (
        <p className="m-0 text-step--1 text-ink-soft">The original pages are no longer stored, so this cannot be cut again.</p>
      )}
      <p className="m-0 text-step--1 text-ink-soft">The box is measured on the page from 0 to 1000: Top and Left from the top-left corner. {problem ? <span className="font-semibold text-caution">{problem}</span> : null}</p>
      <div className="flex flex-wrap items-center gap-3">
        <label className="v2-focus inline-flex min-h-[44px] cursor-pointer items-center rounded-md border border-line-strong bg-surface-raised px-3 text-step-0 font-semibold">
          Upload a picture
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void run(() => adminFigureService.upload(paperId, item.number, f));
            }}
          />
        </label>
        <Button variant="secondary" onClick={() => void run(() => adminFigureService.remove(paperId, item.number))} loading={busy} loadingLabel="Saving" disabled={!item.imageUrl && !item.showsFigure}>
          This question has no figure
        </Button>
        {error ? <span role="alert" className="text-step--1 text-negative">{error}</span> : null}
      </div>
    </Card>
  );
}

/** One catalog paper: the picture cut out for each figure question, with a way to cut it again or remove it. */
export default function FigureReview({ paperId }: { paperId: number }) {
  const load = useLoad(() => adminFigureService.list(paperId), `figures-${paperId}`);
  const [items, setItems] = useState<FigureItem[] | null>(null);
  useEffect(() => {
    if (load.data) setItems(load.data);
  }, [load.data]);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader eyebrow="Content" title="Figures in this paper" />
      <Callout tone="info" title="What students see">
        Each picture below is shown to students above the question. If it is cut wrong, give the page and the box and press Cut again. Changes reach students who start the paper afterwards.
      </Callout>
      {load.loading && !items ? <Loading what="the figures" /> : null}
      {load.error ? <Callout tone="pen" title="Could not load this paper">{load.error.message}</Callout> : null}
      {items && items.length === 0 ? <p className="text-step-0 text-ink-soft">No question in this paper has a figure.</p> : null}
      {(items ?? []).map((i) => (
        <Row key={i.number} paperId={paperId} item={i} onChanged={(n) => setItems((all) => (all ?? []).map((x) => (x.number === n.number ? n : x)))} />
      ))}
    </div>
  );
}
