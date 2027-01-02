import type { Metadata } from 'next';
import PayForStudent from '@/components/pay/PayForStudent';

// The address holds the link's key: keep it out of search engines and out of the referrer sent elsewhere.
export const metadata: Metadata = { title: 'Pay for a student | Ediwell', robots: { index: false, follow: false }, referrer: 'no-referrer' };

export default async function PayPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PayForStudent token={token} />;
}
