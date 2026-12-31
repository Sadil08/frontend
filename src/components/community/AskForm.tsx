'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ui } from '@/components/mypapers/ui';
import { BOARDS, LEVELS, SUBJECTS, communityService, reasonOf } from '@/services/communityService';
import Composer, { useComposer } from './Composer';
import JoinGate from './JoinGate';
import { useCommunityMe } from './useCommunityMe';

export default function AskPage() {
  const who = useCommunityMe();
  return <JoinGate who={who} action="ask a question"><Form /></JoinGate>;
}

function Form() {
  const router = useRouter();
  const c = useComposer();
  const [f, setF] = useState({ title: '', subject: '', otherSubject: '', level: '', board: '', paperCode: '', questionRef: '', topic: '' });
  const [notify, setNotify] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const set = (name: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [name]: e.target.value });

  const select = (name: 'subject' | 'level' | 'board', label: string, options: [string, string][]) => (
    <label className="block min-w-0">
      <span className={ui.label}>{label}</span>
      <select className={ui.input} value={f[name]} onChange={set(name)}>
        <option value="">Choose (optional)</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const text = (name: keyof typeof f, label: string, placeholder: string, max: number) => (
    <label className="block min-w-0">
      <span className={ui.label}>{label}</span>
      <input className={ui.input} value={f[name]} onChange={set(name)} placeholder={placeholder} maxLength={max} />
    </label>
  );

  return (
    <form className={`${ui.card} space-y-t-md`} onSubmit={async (e) => {
      e.preventDefault();
      setSending(true);
      setError('');
      try {
        if (f.title.trim().length < 8) {
          setError('Make the title at least 8 characters.');
          return;
        }
        const imageIds = await c.collect();
        if (!imageIds) return;
        const { id } = await communityService.ask({
          title: f.title, body: c.text, board: f.board || undefined, level: f.level || undefined,
          subject: (f.subject === 'OTHER' ? f.otherSubject : f.subject) || undefined,
          paperCode: f.paperCode || undefined, questionRef: f.questionRef || undefined, topic: f.topic || undefined,
          imageIds, notifyMe: notify,
        });
        router.push(`/questions/${id}`);
      } catch (err) {
        setError(reasonOf(err));
      } finally {
        setSending(false);
      }
    }}>
      {text('title', 'Your question in one line', 'How do I integrate x e^x?', 150)}
      <Composer c={c} id="question-text" label="Details (optional)" />
      <div className="grid gap-t-sm sm:grid-cols-3">
        {select('subject', 'Subject', [...SUBJECTS.map((s) => [s, s] as [string, string]), ['OTHER', 'Another subject']])}
        {select('level', 'Level', LEVELS)}
        {select('board', 'Exam board', BOARDS)}
      </div>
      {f.subject === 'OTHER' && text('otherSubject', 'Which subject?', 'Economics', 40)}
      <fieldset>
        <legend className={ui.label}>From a past paper? (optional)</legend>
        <div className="grid gap-t-sm sm:grid-cols-3">
          {text('paperCode', 'Paper code', '9709/12/M/J/23', 30)}
          {text('questionRef', 'Question number', '5(b)', 20)}
          {text('topic', 'Topic', 'Integration', 60)}
        </div>
      </fieldset>
      <label className="flex min-h-[2.75rem] items-center gap-t-xs text-step-0 text-ink"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Email me when someone answers</label>
      <p className={ui.muted}>Everyone can see this. Do not include your name, school, phone number or email, also in photos.</p>
      {error && <p role="alert" className={ui.alertError}>{error}</p>}
      <button type="submit" className={ui.btnPrimary} disabled={sending || c.busy > 0}>{sending ? 'Posting…' : 'Post question'}</button>
    </form>
  );
}
