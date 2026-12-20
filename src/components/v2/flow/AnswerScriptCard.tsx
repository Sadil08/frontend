'use client';

import { useEffect, useState } from 'react';
import { useLoad } from '@/components/mypapers/useLoad';
import { answerScriptService, scriptSummary, type AnswerScriptResult } from '@/services/answerScriptService';
import { NoCreditError } from '@/services/apiErrors';
import { myPaperService } from '@/services/myPaperService';
import { Button, ButtonLink } from '@/ui/v2/Button';
import { Callout } from '@/ui/v2/Callout';
import { Card } from '@/ui/v2/Card';
import UploadDropzone from './UploadDropzone';

/** Upload the whole answered script once; the AI separates it into answers you then check in the workspace. */
export default function AnswerScriptCard({ paperId, onDone }: { paperId: string; /** Inside the workspace: what to do when the answers are ready to check. */ onDone?: () => void }) {
  const price = useLoad(() => myPaperService.markPrice(paperId), [paperId]);
  const [pages, setPages] = useState<{ fileIds: string[]; uploading: boolean }>({ fileIds: [], uploading: false });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AnswerScriptResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const free = price.data?.mode === 'FREE_PAPER';
  const [cost, setCost] = useState<{ credits: number; maxCredits: number } | null>(null);
  const [asked, setAsked] = useState(0); // asked again after a refusal
  const ids = pages.uploading ? '' : pages.fileIds.join(',');
  useEffect(() => {
    setCost(null);
    if (!ids || free) return;
    let gone = false;
    answerScriptService.price(paperId, ids.split(',')).then(
      (p) => !gone && setCost(p),
      () => !gone && setError('We could not work out the price. Check your connection and add the pages again.'),
    );
    return () => { gone = true; };
  }, [paperId, ids, free, asked]);

  async function read() {
    setBusy(true);
    setError(null);
    try {
      setResult(await answerScriptService.split(paperId, pages.fileIds, cost?.maxCredits));
    } catch (e) {
      setAsked((n) => n + 1);
      setError(e instanceof NoCreditError ? 'You do not have enough credits to read the script yet.' : (e as Error).message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col items-start gap-3" role="group" aria-labelledby="script-h">
      <h2 id="script-h" className="font-serif text-step-1 font-semibold text-ink">Already answered the whole paper on paper?</h2>
      <p className="text-step-0 text-ink-soft">
        Photograph all your answer pages, in order. We separate them into one answer per question, and you check each one before marking. We never change an answer you have already written.
      </p>
      <p className="text-step--1 text-ink-soft" data-testid="script-cost">
        {free ? 'Free with your free paper.' : cost ? `This costs ${cost.credits} credits, and never more than ${cost.maxCredits}.` : 'This costs credits. The price shows once your pages are added.'}
      </p>
      <UploadDropzone kind="ANSWER_PAGE" label="Your answer pages" hint="Photos or a PDF, in the order you wrote them. Up to 20 pages." onChange={setPages} />
      {error ? <Callout tone="pen" title="Could not read the script">{error}</Callout> : null}
      {result ? (
        <Callout tone="positive" title="Script read">
          {scriptSummary(result)} Please check what we read before you mark.
        </Callout>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button size="lg" onClick={() => void read()} loading={busy} loadingLabel="Reading your script" disabled={pages.fileIds.length === 0 || pages.uploading || (!free && cost === null)}>
          Read my script
        </Button>
        {result ? (onDone
          ? <Button variant="secondary" size="lg" onClick={onDone}>Check my answers</Button>
          : <ButtonLink href={`/my-papers/${paperId}/workspace`} variant="secondary" size="lg">Check my answers</ButtonLink>) : null}
      </div>
    </Card>
  );
}
