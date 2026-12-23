'use client';

import { useEffect, useMemo, useState } from 'react';
import { explanationService, saveVoice, savedVoice, type Estimate, type Explanation } from '@/services/explanationService';
import { useVideoOn } from '@/services/featureService';
import { questionStatus } from '@/components/jobs/v2/resultModel';
import type { QuestionResult } from '@/types/marking';
import { Button } from '@/ui/v2/Button';
import { Card } from '@/ui/v2';
import { Sheet } from '@/ui/v2/Sheet';
import ExplanationPlayer from './ExplanationPlayer';
import VoicePicker from './VoicePicker';

export const MAX_WALKTHROUGH = 5;

/** The answered questions that lost marks, the ones that lost most first, at most {@code limit}. */
export function walkthroughQuestions(qs: QuestionResult[], limit = MAX_WALKTHROUGH): QuestionResult[] {
  return qs
    .filter((q) => questionStatus(q) !== 'not-submitted' && q.awarded < q.max)
    .map((q, i) => ({ q, i }))
    .sort((a, b) => b.q.max - b.q.awarded - (a.q.max - a.q.awarded) || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.q);
}

type Item = { q: QuestionResult; price: Estimate | null; video: Explanation | null; state: 'idle' | 'waiting' | 'making' | 'ready' | 'failed'; error?: string };

/**
 * One walkthrough for the whole paper: a video, with a voice, for each question that lost the most marks. Videos already
 * made are reused free; the rest are made one after another, each paid for on its own and shown as soon as it is ready.
 */
export default function PaperWalkthrough({ paperId, jobId, questions }: { paperId: number; jobId: string; questions: QuestionResult[] }) {
  const videoOn = useVideoOn();
  const picked = useMemo(() => walkthroughQuestions(questions), [questions]);
  const [items, setItems] = useState<Item[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [voice, setVoice] = useState('Sulafat');
  const [running, setRunning] = useState(false);
  const [watching, setWatching] = useState<number | null>(null);
  useEffect(() => setVoice(savedVoice()), []);

  // What each video would cost, and which ones already exist.
  useEffect(() => {
    if (!videoOn || picked.length === 0) return;
    let live = true;
    (async () => {
      const found: Item[] = [];
      for (const q of picked) {
        const qid = Number(q.questionId);
        const [video, price] = await Promise.all([
          explanationService.latest(paperId, qid, jobId).catch(() => null),
          explanationService.estimate({ paperId, questionId: qid, jobId }).catch(() => null),
        ]);
        found.push({ q, price, video, state: video ? 'ready' : 'idle' });
      }
      if (!live) return;
      setItems(found);
      setChosen(new Set(found.filter((i) => !i.video).map((i) => i.q.questionId)));
    })();
    return () => { live = false; };
  }, [videoOn, picked, paperId, jobId]);

  if (!videoOn || picked.length === 0 || items.length === 0) return null;

  const todo = items.filter((i) => !i.video && chosen.has(i.q.questionId));
  const credits = todo.reduce((n, i) => n + (i.price?.credits ?? 0), 0);
  const hold = todo.reduce((n, i) => n + (i.price?.holdCredits ?? 0), 0);
  const balance = items.find((i) => i.price)?.price?.balance ?? 0;
  const short = balance < hold;
  const ready = items.filter((i) => i.video);
  const lostMarks = picked.reduce((n, q) => n + (q.max - q.awarded), 0);

  const set = (qid: string, patch: Partial<Item>) => setItems((all) => all.map((i) => (i.q.questionId === qid ? { ...i, ...patch } : i)));

  async function run() {
    setRunning(true);
    for (const i of todo) set(i.q.questionId, { state: 'waiting', error: undefined });
    for (const i of todo) {
      set(i.q.questionId, { state: 'making' });
      try {
        const video = await explanationService.create({ paperId, questionId: Number(i.q.questionId), jobId, voice, maxCredits: i.price?.holdCredits });
        set(i.q.questionId, { video, state: 'ready' });
      } catch (e) {
        set(i.q.questionId, { state: 'failed', error: e instanceof Error ? e.message : 'It did not work.' });
      }
    }
    setRunning(false);
  }

  const current = watching !== null ? ready[watching] : null;

  return (
    <Card aria-labelledby="walk-h" role="region" className="flex flex-col gap-4 sm:p-6" data-testid="paper-walkthrough">
      <div className="flex flex-col gap-1">
        <h2 id="walk-h" className="font-serif text-step-2 font-semibold">Walk me through this paper</h2>
        <p className="m-0 max-w-prose text-step-0 text-ink-soft">
          A short narrated video for each of the {picked.length === 1 ? 'question' : `${picked.length} questions`} where you lost the most marks ({lostMarks} marks in all), biggest loss first. Made by AI: it can be wrong.
        </p>
      </div>

      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {items.map((i) => (
          <li key={i.q.questionId} className="flex flex-wrap items-center gap-3 rounded-t-md border border-line bg-surface-raised p-3" data-testid="walk-item">
            {!i.video && i.state !== 'making' && i.state !== 'waiting' ? (
              <label className="inline-flex min-h-[44px] items-center gap-2 text-step-0 font-semibold text-ink">
                <input type="checkbox" checked={chosen.has(i.q.questionId)} disabled={running} onChange={(e) => setChosen((c) => { const n = new Set(c); if (e.target.checked) n.add(i.q.questionId); else n.delete(i.q.questionId); return n; })} />
                Question {i.q.label}
              </label>
            ) : (
              <span className="min-h-[44px] content-center text-step-0 font-semibold text-ink">Question {i.q.label}</span>
            )}
            <span className="text-step--1 text-ink-soft">{i.q.awarded}/{i.q.max} marks</span>
            <span className="ml-auto text-step--1 text-ink-soft" role="status">
              {i.state === 'making' ? 'Making the video…' : i.state === 'waiting' ? 'Waiting its turn' : i.video ? 'Ready' : i.state === 'failed' ? `Not made: ${i.error}` : i.price ? `${i.price.credits} credits` : ''}
            </span>
            {i.video ? <Button variant="secondary" onClick={() => setWatching(ready.findIndex((r) => r.q.questionId === i.q.questionId))}>Watch</Button> : null}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        {todo.length > 0 ? (
          <Button onClick={run} disabled={running || short}>{running ? 'Making your walkthrough…' : `Make ${todo.length === 1 ? 'the video' : `${todo.length} videos`} (${credits} credits)`}</Button>
        ) : null}
        {ready.length > 0 ? <Button variant={todo.length ? 'secondary' : 'primary'} onClick={() => setWatching(0)}>Play the walkthrough</Button> : null}
        <VoicePicker value={voice} onChange={(v) => { setVoice(v); saveVoice(v); }} />
      </div>
      {todo.length > 0 ? (
        <p className="m-0 text-step--1 text-ink-soft">
          {short ? `You need up to ${hold} credits to make these and have ${balance}.` : `About ${credits} credits, never more than ${hold}. You have ${balance}. Each video is paid for when it is made; a failed one costs nothing.`}
        </p>
      ) : null}

      <Sheet open={current !== null} onClose={() => setWatching(null)} title={current ? `Question ${current.q.label}` : ''} centered>
        {current?.video ? (
          <div className="flex flex-col gap-3">
            <ExplanationPlayer key={current.video.id} explanation={current.video} />
            <div className="flex items-center justify-between gap-3">
              <Button variant="secondary" disabled={watching === 0} onClick={() => setWatching((w) => (w === null ? w : w - 1))}>Earlier video</Button>
              <span className="text-step--1 text-ink-soft">Video {(watching ?? 0) + 1} of {ready.length}</span>
              <Button variant="secondary" disabled={watching === ready.length - 1} onClick={() => setWatching((w) => (w === null ? w : w + 1))}>Next video</Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </Card>
  );
}
