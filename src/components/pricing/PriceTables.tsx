'use client';

import { useLoad } from '@/components/mypapers/useLoad';
import { money, pricingService, type Prices } from '@/services/pricingService';
import { Button, Callout, ButtonLink, Card } from '@/ui/v2';

/** The live price list: packs for money, and what each thing costs in credits. */
export default function PriceTables() {
  const { data, loading, error, reload } = useLoad<Prices>(() => pricingService.list(), []);
  if (loading && !data) return <p role="status" className="mt-6 text-ink-soft">Loading prices...</p>;
  if (error || !data) {
    return (
      <div className="mt-6">
        <Callout tone="pen" title="We could not load the prices">
          {error}
          <div className="mt-3"><Button variant="secondary" onClick={reload}>Try again</Button></div>
        </Callout>
      </div>
    );
  }
  // what a pack buys, worked out from the live price of the smallest mark-your-own-paper job
  const smallPaper = data.actions.find((a) => a.code === 'MARK_25');
  return (
    <div className="mt-6 flex flex-col gap-8">
      <section aria-labelledby="packs-h">
        <h2 id="packs-h" className="font-serif text-step-2 font-semibold text-ink">Credit packs</h2>
        <ul className="m-0 mt-3 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {data.packs.map((p) => (
            <li key={p.code}>
              <Card className="flex h-full flex-col gap-1 p-4">
                <h3 className="font-serif text-step-1 font-bold text-ink">{p.label}</h3>
                <p className="font-serif text-step-3 font-bold tabular-nums text-ink">{money(p)}</p>
                <p className="tabular-nums text-ink-soft">
                  {p.credits} credits{p.validMonths ? `, valid for ${p.validMonths} months` : ''}
                </p>
                {smallPaper ? (
                  <p className="text-ink-soft">About {Math.floor(p.credits / smallPaper.credits)} papers of up to 25 marks</p>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
        <div className="mt-3"><ButtonLink href="/wallet">Buy credits</ButtonLink></div>
        <p className="mt-2 text-ink-soft">Student? On the credits page you can ask a parent to pay: they get a link and need no account.</p>
      </section>
      <section aria-labelledby="actions-h">
        <h2 id="actions-h" className="font-serif text-step-2 font-semibold text-ink">What things cost</h2>
        <table className="mt-3 w-full border-collapse text-left text-step-0">
          <thead>
            <tr className="border-b border-line-strong text-ink-soft">
              <th scope="col" className="py-2 pr-3 font-semibold">What</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Credits</th>
              <th scope="col" className="py-2 text-right font-semibold">Never more than</th>
            </tr>
          </thead>
          <tbody>
            {data.actions.map((a) => (
              <tr key={a.code} className="border-b border-line">
                <th scope="row" className="py-2 pr-3 font-normal text-ink">{a.label}</th>
                <td className="py-2 pr-3 text-right tabular-nums text-ink">{a.credits}</td>
                {/* a bought paper or attempt has one price; only AI work run on demand can cost more */}
                <td className="py-2 text-right tabular-nums text-ink-soft">{a.code === 'BUNDLE_PAPER' || a.code === 'EXTRA_ATTEMPT' ? a.credits : a.maxCredits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
