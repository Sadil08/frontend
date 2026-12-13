import type { Faq } from '@/content/marketing';

/** FAQ as native disclosure widgets: keyboard and screen-reader support for free, no client JS, answers stay in the HTML. */
export default function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="divide-y divide-line rounded-t-lg border border-line bg-surface-raised">
      {faqs.map((f) => (
        <details key={f.q} className="group px-4">
          <summary className="v2-focus flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 py-2 font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{f.q}</span>
            <span aria-hidden="true" className="shrink-0 text-step-2 leading-none text-ink-soft group-open:hidden">+</span>
            <span aria-hidden="true" className="hidden shrink-0 text-step-2 leading-none text-ink-soft group-open:inline">&minus;</span>
          </summary>
          <p className="pb-4 text-step-0 text-ink-soft">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
