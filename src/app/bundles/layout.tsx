import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DEFAULT_BRAND } from '@/config/brandDefaults';
import { pageMetadata } from '@/content/seo';

/** Bundles are being added, so the catalogue is offered to search engines. */
export const metadata: Metadata = pageMetadata(DEFAULT_BRAND, {
  path: '/bundles',
  title: `Maths past paper bundles to mark with AI | ${DEFAULT_BRAND.name}`,
  description: `Cambridge and Edexcel maths past paper bundles: answer by hand or typing and see every mark explained. Free first paper with Google sign-in.`,
});

/**
 * The bundle list loads in the browser, so the first HTML had only "Loading…" and Google
 * judged the page a soft 404. This plain text is sent with the page, so it has real content.
 */
function AboutBundles() {
  return (
    <section aria-labelledby="about-bundles" className="mx-auto max-w-3xl px-4 pb-12 pt-4 text-ink">
      <h2 id="about-bundles" className="font-serif text-step-2 font-bold">About maths past paper bundles</h2>
      <p className="mt-3 text-step-0 text-ink-soft">
        A bundle is a set of maths past papers you can work through in one place. Pick a Cambridge or Edexcel
        paper, write your answers by hand or type them, and {DEFAULT_BRAND.name} marks them line by line with AI.
        Every mark comes with an explanation of where it was earned or lost, so you can see what to fix.
      </p>
      <h3 className="mt-6 font-serif text-step-1 font-bold">How it works</h3>
      <ol className="mt-2 list-decimal space-y-1 pl-6 text-step-0 text-ink-soft">
        <li>Choose a bundle and open a paper.</li>
        <li>Answer the questions on paper and upload a photo, or type your working.</li>
        <li>Get your marks and a line-by-line explanation of each step.</li>
      </ol>
      <p className="mt-6 text-step-0 text-ink-soft">
        Your first paper is free when you sign in with Google. See <Link className="underline" href="/pricing">pricing</Link>,
        read <Link className="underline" href="/students">how it works for students</Link>, or browse
        the <Link className="underline" href="/guides">study guides</Link>.
      </p>
    </section>
  );
}

export default function BundlesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <AboutBundles />
    </>
  );
}
