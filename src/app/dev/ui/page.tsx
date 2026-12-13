import { notFound } from 'next/navigation';
import Gallery from './Gallery';

export const metadata = { title: 'UI v2 gallery (dev only)', robots: { index: false, follow: false } };

/** Component gallery for the v2 design system. Exists only outside production builds; production answers 404. */
export default function DevUiPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Gallery />;
}
