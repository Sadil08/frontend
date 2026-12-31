'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import MathText from '@/components/workspace/MathText';
import { ui } from '@/components/mypapers/ui';
import { communityService, reasonOf, tagsOf, type CommunityAnswer, type CommunityQuestion } from '@/services/communityService';
import { Pictures, PostActions, Tags, when } from './bits';
import Composer, { useComposer } from './Composer';
import JoinGate from './JoinGate';
import { useCommunityMe } from './useCommunityMe';

export default function QuestionView({ id, initial }: { id: number; initial?: CommunityQuestion | null }) {
  const router = useRouter();
  const who = useCommunityMe();
  const [q, setQ] = useState<CommunityQuestion | null>(initial ?? null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(false);

  const load = useCallback(async () => {
    try {
      setQ(await communityService.get(id));
      setMissing(false);
    } catch (e) {
      if ((e as { response?: { status?: number } }).response?.status === 404) setMissing(true);
      else setError(reasonOf(e));
    }
  }, [id]);

  // wait for the session, so "my post" and "my vote" are right
  useEffect(() => {
    if (!who.loading) void load();
  }, [who.loading, who.user, load]);

  const act = async (action: () => Promise<unknown>) => {
    setError('');
    try {
      await action();
      await load();
    } catch (e) {
      setError(reasonOf(e));
      throw e;
    }
  };
  const tryAct = (action: () => Promise<unknown>) => void act(action).catch(() => {});

  if (missing) {
    return (
      <div className={ui.card}>
        <p className="text-step-0 text-ink">This question is not here. It may have been deleted.</p>
        <Link href="/questions" className={`${ui.btnSecondary} mt-t-sm no-underline`}>All questions</Link>
      </div>
    );
  }
  if (!q) return <p role="status" className={ui.muted}>{error || 'Loading…'}</p>;

  const admin = !!who.me?.admin;
  const signedIn = !!who.user;
  const hideAnswers = !shown && !q.mine && q.answers.length > 0 && !q.answers.some((a) => a.mine);

  return (
    <div className="space-y-t-lg">
      <Link href="/questions" className={`${ui.btnLink} inline-flex min-h-[44px] items-center`}>All questions</Link>
      {error && <p role="alert" className={ui.alertError}>{error}</p>}
      <article className={ui.card}>
        {q.hidden && <p className={`${ui.alertWarn} mb-t-sm`}>Hidden after reports. Only you and our team can see it.</p>}
        <h1 className="break-words text-step-2 font-semibold text-ink"><MathText text={q.title} /></h1>
        <p className={`${ui.muted} mt-t-2xs`}>{q.author} · {when(q.createdAt)}</p>
        <Tags tags={tagsOf(q)} />
        {q.body && <div className="mt-t-md overflow-x-auto break-words text-step-0 text-ink"><MathText text={q.body} /></div>}
        <Pictures images={q.images} what="Question" />
        <div className="mt-t-md flex flex-wrap items-center gap-t-sm">
          <VoteButton score={q.score} voted={q.voted} disabled={q.mine || !signedIn} onVote={() => tryAct(() => communityService.vote('question', q.id))} />
          <PostActions what="question" canDelete={q.mine || admin} canReport={signedIn && !q.mine}
            onDelete={async () => { await communityService.remove('question', q.id); router.push('/questions'); }}
            onReport={(reason) => act(() => communityService.report('question', q.id, reason))} />
        </div>
      </article>

      <section aria-labelledby="answers" className="space-y-t-sm">
        <h2 id="answers" className={ui.h2}>{q.answers.length === 0 ? 'No answers yet' : `${q.answers.length} ${q.answers.length === 1 ? 'answer' : 'answers'}`}</h2>
        {hideAnswers ? (
          <div className={ui.card}>
            <p className="text-step-0 text-ink">Try it yourself first, then compare.</p>
            <button type="button" className={`${ui.btnPrimary} mt-t-sm`} onClick={() => setShown(true)}>Show answers</button>
          </div>
        ) : (
          q.answers.map((a) => <AnswerCard key={a.id} a={a} q={q} who={who} act={act} />)
        )}
      </section>

      <section aria-labelledby="your-answer" className="space-y-t-sm">
        <h2 id="your-answer" className={ui.h2}>Your answer</h2>
        <JoinGate who={who} action="answer"><AnswerForm questionId={q.id} onPosted={async () => { setShown(true); await load(); }} /></JoinGate>
      </section>
    </div>
  );
}

function VoteButton({ score, voted, disabled, onVote }: { score: number; voted: boolean; disabled: boolean; onVote: () => void }) {
  return (
    <button type="button" className={voted ? ui.btnPrimary : ui.btnSecondary} aria-pressed={voted} disabled={disabled} onClick={onVote}>
      Helpful{score > 0 ? ` · ${score}` : ''}
    </button>
  );
}

function AnswerCard({ a, q, who, act }: { a: CommunityAnswer; q: CommunityQuestion; who: ReturnType<typeof useCommunityMe>; act: (f: () => Promise<unknown>) => Promise<void> }) {
  const [commenting, setCommenting] = useState(false);
  const [comment, setComment] = useState('');
  const admin = !!who.me?.admin;
  const signedIn = !!who.user;
  const tryAct = (f: () => Promise<unknown>) => void act(f).catch(() => {});
  return (
    <article className={`${ui.card} ${a.accepted ? 'border-accent' : ''}`} aria-label={`Answer by ${a.author}`}>
      {a.accepted && <p className="mb-t-xs text-step--1 font-semibold text-accent">Accepted by the person who asked</p>}
      {a.hidden && <p className={`${ui.alertWarn} mb-t-sm`}>Hidden after reports.</p>}
      <p className={ui.muted}>{a.author} · {when(a.createdAt)}</p>
      {a.body && <div className="mt-t-xs overflow-x-auto break-words text-step-0 text-ink"><MathText text={a.body} /></div>}
      <Pictures images={a.images} what="Answer" />
      <div className="mt-t-sm flex flex-wrap items-center gap-t-sm">
        <VoteButton score={a.score} voted={a.voted} disabled={a.mine || !signedIn} onVote={() => tryAct(() => communityService.vote('answer', a.id))} />
        {q.mine && <button type="button" className={ui.btnSecondary} onClick={() => tryAct(() => communityService.accept(q.id, a.accepted ? null : a.id))}>{a.accepted ? 'Undo accept' : 'This solved it'}</button>}
        {signedIn && who.me?.nickname && !who.me.blocked && <button type="button" className={ui.btnSecondary} aria-expanded={commenting} onClick={() => setCommenting(!commenting)}>Comment</button>}
        <PostActions what="answer" canDelete={a.mine || admin} canReport={signedIn && !a.mine}
          onDelete={() => act(() => communityService.remove('answer', a.id))}
          onReport={(reason) => act(() => communityService.report('answer', a.id, reason))} />
      </div>
      {a.comments.length > 0 && (
        <ul className="mt-t-sm list-none space-y-t-2xs border-l-2 border-line p-0 pl-t-sm">
          {a.comments.map((c) => (
            <li key={c.id}>
              <div className="overflow-x-auto break-words text-step--1 text-ink"><strong>{c.author}</strong>{c.hidden && ' (hidden)'}: <MathText text={c.body} /></div>
              <PostActions what="comment" canDelete={c.mine || admin} canReport={signedIn && !c.mine}
                onDelete={() => act(() => communityService.remove('comment', c.id))}
                onReport={(reason) => act(() => communityService.report('comment', c.id, reason))} />
            </li>
          ))}
        </ul>
      )}
      {commenting && (
        <form className="mt-t-sm flex gap-t-sm" onSubmit={(e) => {
          e.preventDefault();
          tryAct(async () => { await communityService.comment(a.id, comment); setComment(''); setCommenting(false); });
        }}>
          <input className={ui.input} aria-label="Your comment" maxLength={600} value={comment} onChange={(e) => setComment(e.target.value)} />
          <button type="submit" className={ui.btnPrimary} disabled={!comment.trim()}>Post</button>
        </form>
      )}
    </article>
  );
}

function AnswerForm({ questionId, onPosted }: { questionId: number; onPosted: () => Promise<void> }) {
  const c = useComposer();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  return (
    <form className={`${ui.card} space-y-t-sm`} onSubmit={async (e) => {
      e.preventDefault();
      setSending(true);
      setError('');
      try {
        const imageIds = await c.collect();
        if (!imageIds) return;
        if (!c.text.trim() && !imageIds.length) {
          setError('Type, write or add a photo of your answer.');
          return;
        }
        await communityService.answer(questionId, c.text, imageIds);
        c.reset();
        await onPosted();
      } catch (err) {
        setError(reasonOf(err));
      } finally {
        setSending(false);
      }
    }}>
      <Composer c={c} id="answer-text" label="Explain your answer" />
      {error && <p role="alert" className={ui.alertError}>{error}</p>}
      <button type="submit" className={ui.btnPrimary} disabled={sending || c.busy > 0}>{sending ? 'Posting…' : 'Post answer'}</button>
    </form>
  );
}
