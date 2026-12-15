'use client';

import { useState } from 'react';
import apiClient from '@/utils/apiClient';
import { Button } from '@/ui/v2/Button';

const ACCOUNTS = [
  { email: 'fm32b@dev.test', title: 'Mechanics: marked paper, and a note with videos', role: 'STUDENT', next: '/notes' },
  { email: 'fm13b@dev.test', title: 'Curve sketching: marked paper, and a note with a graph video', role: 'STUDENT', next: '/notes' },
  { email: 'kid3@dev.test', title: 'Student with several notes', role: 'STUDENT', next: '/notes' },
  { email: 'tryme@dev.test', title: 'Upload your own paper (adds 3 papers and 20 AI credits)', role: 'STUDENT', next: '/my-papers/new', credits: true },
  { email: 'admin3@dev.test', title: 'Admin', role: 'ADMIN', next: '/admin' },
];

/**
 * The backend only offers this helper with the dev profile and only to the same computer. English only: students
 * never see this page.
 */
export default function TestSignIn() {
  const [error, setError] = useState('');

  const signIn = async (a: (typeof ACCOUNTS)[number]) => {
    setError('');
    try {
      const { data } = await apiClient.post<{ token: string }>('/api/dev/test-user', {
        email: a.email, role: a.role, paperCredits: a.credits ? 3 : 0, aiCredits: a.credits ? 20 : 0,
      });
      localStorage.setItem('token', data.token);
      window.location.assign(a.next);
    } catch {
      setError('Could not sign in. Is the backend running with the dev profile on this computer?');
    }
  };

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-6">
      <h1 className="m-0 font-serif text-step-3 font-semibold text-ink">Test sign-in</h1>
      <p className="m-0 text-step-0 text-ink-soft">Local test accounts only. No password.</p>
      {ACCOUNTS.map((a) => (
        <Button key={a.email} variant="secondary" onClick={() => signIn(a)}>{a.title}</Button>
      ))}
      {error ? <p role="alert" className="m-0 text-step-0 text-pen">{error}</p> : null}
    </main>
  );
}
