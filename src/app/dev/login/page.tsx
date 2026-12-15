import { notFound } from 'next/navigation';
import TestSignIn from './TestSignIn';

export const metadata = { title: 'Test sign-in (dev only)', robots: { index: false, follow: false } };

/** One-click sign-in as a test user on your own computer. Production builds answer 404. */
export default function DevLoginPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <TestSignIn />;
}
